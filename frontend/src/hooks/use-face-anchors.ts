import {facialAnchorEngine} from '@/utils/face-anchors';
// Return a stable imperative calculator; tracking does not drive React renders.
export function useFaceAnchors(){return facialAnchorEngine;}
