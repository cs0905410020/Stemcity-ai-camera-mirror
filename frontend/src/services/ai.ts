import { API_URL } from './api';
let token: string | null = null;
export function mirrorSession() { if (!token) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
} return token; }
export async function aiRequest<T>(path: string, body?: unknown, signal?: AbortSignal, method?: string): Promise<T> {
    const response = await fetch(`${API_URL}/api/v1${path}`, { method: method ?? (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-Mirror-Session': mirrorSession() }, body: body ? JSON.stringify(body) : undefined, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000), cache: 'no-store' });
    if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.detail === 'string' ? data.detail : data?.detail?.message ?? `AI request failed (${response.status})`);
    }
    return response.json() as Promise<T>;
}
export async function aiImage(id: string, signal?: AbortSignal) { const response = await fetch(`${API_URL}/api/v1/tryon/jobs/${id}/result`, { headers: { 'X-Mirror-Session': mirrorSession() }, cache: 'no-store', signal }); if (!response.ok)
    throw new Error('AI result is unavailable or expired.'); return response.blob(); }
export const canvasBlob = (canvas: HTMLCanvasElement, type = 'image/png') => new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image capture failed')), type, .92));
export const blobData = (blob: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('Image could not be read')); reader.readAsDataURL(blob); });
export function downloadAI(blob: Blob, name = 'stemcity-ai-visualization.png') { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
