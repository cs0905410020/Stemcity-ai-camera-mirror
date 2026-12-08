import {useCallback} from 'react';
import type {useMirrorCapture} from './use-mirror-capture';
import {useOutfitStore} from '@/stores/outfits';
export function useOutfitCapture(capture:ReturnType<typeof useMirrorCapture>){const take=capture.capture;return useCallback(async()=>{const snapshot=await take();if(!snapshot)throw new Error('Look capture failed. Start the camera and keep selected items aligned.');return useOutfitStore.getState().add(snapshot);},[take]);}
