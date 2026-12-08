import {useMemo} from 'react';
import {useFaceAnchors} from './use-face-anchors';
import {useOverlayTransform} from './use-overlay-transform';
export function useVirtualOverlay(){const anchors=useFaceAnchors(),transforms=useOverlayTransform();return useMemo(()=>({anchors,transforms}),[anchors,transforms]);}
