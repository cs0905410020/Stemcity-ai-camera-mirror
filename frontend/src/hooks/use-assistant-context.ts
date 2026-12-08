import {useAssistantStore} from '@/stores/assistant';
import {useOutfitStore} from '@/stores/outfits';
import {currentLook} from '@/services/look-configuration';
export function assistantContext(mode:string){const s=useAssistantStore.getState();return {mode,lastAction:s.lastAction,pending:s.pending,occasion:s.occasion,preferences:s.preferences,lookCount:useOutfitStore.getState().looks.length,language:s.settings.language};}
export function backendContext(mode:string){const c=assistantContext(mode);return {mode,look:currentLook().look,occasion:c.occasion,preferences:c.preferences,last_action:c.lastAction,pending:c.pending,look_count:c.lookCount,language:c.language};}
export function useAssistantContext(){return assistantContext;}
