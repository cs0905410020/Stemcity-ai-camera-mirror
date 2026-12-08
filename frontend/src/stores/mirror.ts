import { create } from 'zustand';
import type { ConnectionStatus, TrackingResult } from '@/types/tracking';
interface MirrorState {
  connection: ConnectionStatus; result: TrackingResult | null; error: string | null;
  showFace: boolean; showPose: boolean; trackingFps: number; fps: number;
  update: (state: Partial<Omit<MirrorState, 'update'>>) => void;
}
export const useMirror = create<MirrorState>((set) => ({
  connection: 'offline', result: null, error: null, showFace: true, showPose: true, trackingFps: 15, fps: 0,
  update: (state) => set(state),
}));
