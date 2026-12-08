import { create } from 'zustand';
import type { ConnectionStatus, TrackingResult } from '@/types/tracking';
interface MirrorState {
  connection: ConnectionStatus; result: TrackingResult | null; error: string | null;
  showFace: boolean; showPose: boolean; trackingFps: number; fps: number;
  diagnostics: boolean; occlusion: boolean; receivedAt: number; roundTripMs: number;
  objectFit:'contain'|'cover';
  liveComparison:boolean;coaching:boolean;hands:boolean;
  update: (state: Partial<Omit<MirrorState, 'update'>>) => void;
}
export const useMirror = create<MirrorState>((set) => ({
  connection: 'offline', result: null, error: null, showFace: true, showPose: true, trackingFps: 15, fps: 0,
  diagnostics: false, occlusion: false, receivedAt: 0, roundTripMs: 0,
  objectFit:'contain',
  liveComparison:false,coaching:false,hands:false,
  update: (state) => set(state),
}));
