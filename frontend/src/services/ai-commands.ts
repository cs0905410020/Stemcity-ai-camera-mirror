import { useTryOnStore } from '@/stores/tryon';
import type { MirrorAction } from '@/types/assistant';
import type { useAITryOn } from '@/hooks/use-ai-try-on';
export async function executeAICommand(action: MirrorAction, ai: ReturnType<typeof useAITryOn>, open: () => void) {
    const s = useTryOnStore.getState(), p = action.parameters;
    open();
    if (p.operation === 'live' || p.operation === 'enhanced') {
        s.updateAI({ renderingMode: p.operation });
        return `Switched to ${p.operation} preview.`;
    }
    if (p.operation === 'cancel') {
        if (!s.aiBusy)
            throw new Error('No active AI generation to cancel.');
        await ai.cancel();
        return 'Cancelled this mirror job. A remote provider may continue processing or billing.';
    }
    if (p.operation === 'download') {
        const result = s.aiResults.at(-1);
        if (!result)
            throw new Error('No generated AI result is available.');
        ai.download(result);
        return 'Requested a local download of the labeled AI visualization.';
    }
    if (p.operation === 'original') {
        if (!s.aiResults.length)
            throw new Error('No captured AI source/result pair is available.');
        s.updateAI({ renderingMode: 'ai', aiOriginal: true });
        return 'Showing the original source image in AI comparison.';
    }
    if (p.operation === 'compare') {
        if (s.aiResults.length < 2)
            throw new Error('Generate two AI results before comparing them.');
        s.updateAI({ renderingMode: 'ai', aiCompare: true });
        return 'Opened the two latest AI-generated outfits.';
    }
    if (p.category || p.color) {
        const item = s.items.find(i => i.active && (!p.category || i.category === p.category) && (!p.color || i.colors.includes(String(p.color))));
        if (!item)
            throw new Error('That garment/color is unavailable.');
        s.select(item);
        if (p.color)
            s.customize({ color: String(p.color) });
        s.updateAI({ uploaded: null });
    }
    if (p.operation === 'regenerate')
        s.updateAI({ aiSettings: { ...s.aiSettings, seed: (s.aiSettings.seed + 1) % 4294967296 } });
    s.updateAI({ renderingMode: 'ai', aiOriginal: false });
    const job = await ai.generate(p.operation === 'regenerate');
    return `AI still-image job ${job.status}. The live camera remains separate.`;
}
