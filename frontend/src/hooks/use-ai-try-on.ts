'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { useTryOnStore } from '@/stores/tryon';
import { useMirror } from '@/stores/mirror';
import { useOverlayStore } from '@/stores/overlays';
import { useOutfitStore } from '@/stores/outfits';
import type { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
import type { AIResult, AISettings, HardwareReport, ProviderStatus, InferenceJob, QualityReport, UploadedGarment, AICategory } from '@/types/ai';
import { aiRequest, aiImage, canvasBlob, blobData, downloadAI, mirrorSession } from '@/services/ai';
import { API_URL } from '@/services/api';
const finished = new Set(['completed', 'failed', 'cancelled', 'expired']);
export function useAITryOn(video: RefObject<HTMLVideoElement | null>, renderer: RefObject<VirtualOverlayRenderer | null>) {
    const controller = useRef<AbortController | null>(null), source = useRef<{
        original: Blob;
        preview: Blob | null;
        data: string;
    } | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), mounted = useRef(true);
    const fail = (e: unknown) => useTryOnStore.getState().updateAI({ aiError: e instanceof Error ? e.message : String(e), aiBusy: false });
    const refresh = async () => { try {
        const [hardware, providers] = await Promise.all([aiRequest<HardwareReport>('/ai/hardware'), aiRequest<ProviderStatus[]>('/ai/providers')]);
        if (mounted.current)
            useTryOnStore.getState().updateAI({ hardware, providers });
    }
    catch (e) {
        fail(e);
    } };
    const frame = async (reuse = false) => {
        if (reuse && source.current)
            return source.current;
        const v = video.current;
        if (!v || v.readyState < 2 || !v.videoWidth)
            throw new Error('Start the camera before capturing an AI preview.');
        const mirror = useMirror.getState(), result = mirror.result;
        if (!result || performance.now() - mirror.receivedAt > 700 || !result.face.length || ![11, 12].every(i => (result.pose[i]?.visibility ?? 0) >= .65))
            throw new Error('Keep your face and shoulders visible and wait for current tracking.');
        if (result.person_count > 1)
            throw new Error('Only one person may be in an AI source frame.');
        const canvas = document.createElement('canvas');
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            throw new Error('Camera capture unavailable.');
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(v, 0, 0);
        let preview: Blob | null = null;
        try {
            const pair = renderer.current?.capturePair(v);
            if (pair) {
                const original = await canvasBlob(pair.original);
                preview = await canvasBlob(pair.customized);
                source.current = { original, preview, data: await blobData(original) };
                return source.current;
            }
        }
        catch { /* Original remains usable when optional live overlays cannot be captured. */ }
        const original = await canvasBlob(canvas);
        source.current = { original, preview, data: await blobData(original) };
        return source.current;
    };
    const validate = async () => { if (!confirm('Capture one camera frame and send it to the configured mirror backend for temporary image-quality analysis? No external AI provider is used.'))
        return null; const captured = await frame(); const quality = await aiRequest<QualityReport>('/tryon/validate', { image: captured.data }); useTryOnStore.getState().updateAI({ aiQuality: quality }); return quality; };
    const configure = async (values: AISettings) => { const remote = values.provider !== 'local'; if (remote && (!values.remote_consent || values.local_only))
        throw new Error('Disable local-only and explicitly consent to the selected image provider first.'); const settings = await aiRequest<AISettings>('/ai/settings', { settings: values, confirm_remote: values.remote_consent }, undefined, 'PUT'); useTryOnStore.getState().updateAI({ aiSettings: settings }); };
    const upload = async (file: File, category: AICategory) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 6000000)
            throw new Error('Choose a JPEG, PNG or WebP garment of at most 6 MB.');
        const uploaded = await aiRequest<UploadedGarment>('/garments/upload', { image: await blobData(file), name: file.name.slice(0, 120), category });
        useTryOnStore.getState().updateAI({ uploaded, aiError: null });
        return uploaded;
    };
    const preprocess = async (remove_background: boolean, rotation: number, crop?: number[]) => { const s = useTryOnStore.getState(); if (!s.uploaded)
        throw new Error('Upload a garment first.'); const uploaded = await aiRequest<UploadedGarment>('/garments/preprocess', { garment_id: s.uploaded.id, remove_background, rotation, crop }); useTryOnStore.getState().updateAI({ uploaded }); };
    const removeUpload = async () => { const s = useTryOnStore.getState(); if (s.uploaded)
        await aiRequest(`/garments/${s.uploaded.id}`, undefined, undefined, 'DELETE'); s.updateAI({ uploaded: null }); };
    const pollRef = useRef<(id: string, context: Omit<AIResult, 'job' | 'blob' | 'url' | 'originalUrl' | 'previewUrl'>) => Promise<void>>(async () => { });
    const poll = async (id: string, context: Omit<AIResult, 'job' | 'blob' | 'url' | 'originalUrl' | 'previewUrl'>) => {
        try {
            const job = await aiRequest<InferenceJob>(`/tryon/jobs/${id}`, undefined, controller.current?.signal);
            if (!mounted.current || controller.current?.signal.aborted)
                return;
            useTryOnStore.getState().updateAI({ aiJob: job });
            if (job.status === 'completed') {
                const blob = await aiImage(id, controller.current?.signal);
                if (!mounted.current || controller.current?.signal.aborted)
                    return;
                const result: AIResult = { ...context, job, blob, url: URL.createObjectURL(blob), originalUrl: URL.createObjectURL(context.original), previewUrl: context.preview ? URL.createObjectURL(context.preview) : null };
                const old = useTryOnStore.getState().aiResults;
                old.slice(0, Math.max(0, old.length - 3)).forEach(revoke);
                useTryOnStore.getState().updateAI({ aiResults: [...old.slice(-3), result], aiBusy: false });
            }
            else if (finished.has(job.status))
                useTryOnStore.getState().updateAI({ aiBusy: false, aiError: job.error?.message ?? (job.status === 'cancelled' ? 'Generation cancelled.' : 'Generation expired.') });
            else
                timer.current = setTimeout(() => void pollRef.current(id, context), 1000);
        }
        catch (e) {
            if (!controller.current?.signal.aborted)
                fail(e);
        }
    };
    pollRef.current = poll;
    const generate = async (reuse = false) => {
        const s = useTryOnStore.getState();
        if (s.aiBusy || s.aiJob && !finished.has(s.aiJob.status))
            throw new Error('A generation is already running.');
        const available = s.providers.find(p => p.id === s.aiSettings.provider);
        if (!available?.available)
            throw new Error(available?.reason ?? 'Refresh AI provider status before generating.');
        if (!s.uploaded && !s.selected)
            throw new Error('Select a catalogue garment or upload a garment first.');
        if (!confirm(`Capture and temporarily process ${reuse ? 'the previous captured frame' : 'one camera frame'} for an AI clothing visualization? ${s.aiSettings.provider === 'local' ? 'Local mirror backend only.' : `Images will be sent to ${s.aiSettings.provider === 'fashn' ? 'FASHN (api.fashn.ai)' : (s.providers.find(p => p.id === 'remote')?.destination ?? 'the unconfigured remote server')}. Provider retention and cancellation rules apply.`} Identity, sizing and garment details are not guaranteed.`))
            throw new Error('Generation consent was not granted.');
        if (s.aiSettings.provider !== 'local' && (s.aiSettings.local_only || !s.aiSettings.remote_consent))
            throw new Error('Remote image consent is required in AI settings.');
        s.updateAI({ aiBusy: true, aiError: null });
        controller.current?.abort();
        controller.current = new AbortController();
        try {
            const captured = await frame(reuse), quality = await aiRequest<QualityReport>('/tryon/validate', { image: captured.data }, controller.current.signal);
            s.updateAI({ aiQuality: quality });
            if (!quality.valid)
                throw new Error('Camera resolution is insufficient.');
            const override = quality.warnings.length ? confirm(quality.warnings.join('\n') + '\nContinue despite these non-critical image warnings?') : false;
            if (quality.warnings.length && !override)
                throw new Error('Improve the image and retry.');
            let garment = s.uploaded;
            if (!garment && s.selected && s.configuration && renderer.current) {
                const texture = await renderer.current.garments.prepare(s.selected, s.configuration);
                garment = await aiRequest<UploadedGarment>('/garments/upload', { image: texture.toDataURL('image/png'), name: s.selected.name, category: s.selected.category }, controller.current.signal);
            }
            if (!garment)
                throw new Error('Prepared garment image is unavailable.');
            const job = await aiRequest<InferenceJob>('/tryon/generate', { image: captured.data, garment_id: garment.id, category: garment.category, provider: s.aiSettings.provider, quality: s.aiSettings.quality, seed: s.aiSettings.seed, consent_local_image: true, consent_remote: s.aiSettings.remote_consent, override_warnings: override }, controller.current.signal);
            s.updateAI({ aiJob: job, renderingMode: 'ai' });
            const overlays = Object.values(useOverlayStore.getState().selected);
            const context = { original: captured.original, preview: captured.preview, name: garment.name, look: { clothing: !s.uploaded && s.configuration ? structuredClone(s.configuration) : null, overlays: overlays.map(o => structuredClone(o.configuration)) }, selection: { clothing: !s.uploaded && s.selected ? structuredClone(s.selected) : null, overlays: structuredClone(overlays) } };
            void poll(job.id, context);
            return job;
        }
        catch (e) {
            fail(e);
            throw e;
        }
    };
    const cancel = async () => { controller.current?.abort(); if (timer.current)
        clearTimeout(timer.current); const s = useTryOnStore.getState(); s.updateAI({ aiBusy: false }); if (s.aiJob && !finished.has(s.aiJob.status)) {
        const job = await aiRequest<InferenceJob>(`/tryon/jobs/${s.aiJob.id}/cancel`, {});
        s.updateAI({ aiJob: job });
    } };
    const clear = async () => { await cancel(); await aiRequest('/ai/session', undefined, undefined, 'DELETE'); const s = useTryOnStore.getState(); s.aiResults.forEach(revoke); source.current = null; s.updateAI({ aiResults: [], uploaded: null, aiJob: null, aiQuality: null, aiSettings: { ...s.aiSettings, provider: 'local', local_only: true, remote_consent: false } }); };
    const save = (value: AIResult) => { if (!confirm('Add this labeled AI visualization and source frame to the local session gallery? Persistent saving requires the gallery’s separate consent.'))
        return; const image = new Image(); image.onload = () => { useOutfitStore.getState().add({ id: crypto.randomUUID(), created_at: value.job.completed_at ?? new Date().toISOString(), blob: value.blob, originalBlob: value.original, width: image.naturalWidth, height: image.naturalHeight, look: value.look, selection: value.selection, generation: { mode: 'ai', model: value.job.model, provider: value.job.provider, timestamp: value.job.completed_at ?? value.job.created_at, restorable: value.selection.clothing !== null } }, `AI visualization · ${value.name}`); }; image.src = value.url; };
    const initialRefresh = useRef(refresh);
    initialRefresh.current = refresh;
    useEffect(() => { mounted.current = true; void initialRefresh.current(); return () => { mounted.current = false; controller.current?.abort(); if (timer.current)
        clearTimeout(timer.current); const state = useTryOnStore.getState(); if (state.aiJob || state.uploaded || state.aiResults.length)
        void fetch(`${API_URL}/api/v1/ai/session`, { method: 'DELETE', headers: { 'X-Mirror-Session': mirrorSession() }, keepalive: true }).catch(() => { }); state.aiResults.forEach(revoke); source.current = null; state.updateAI({ aiResults: [], aiBusy: false, aiJob: null, uploaded: null }); }; }, []);
    return { refresh, validate, configure, upload, preprocess, removeUpload, generate, cancel, clear, save, download: (result: AIResult) => downloadAI(result.blob), fail };
}
function revoke(value: AIResult) { URL.revokeObjectURL(value.url); URL.revokeObjectURL(value.originalUrl); if (value.previewUrl)
    URL.revokeObjectURL(value.previewUrl); }
