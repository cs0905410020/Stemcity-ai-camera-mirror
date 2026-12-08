export interface Landmark { x: number; y: number; z: number; visibility: number | null }
export interface ModelStatus { state: 'idle' | 'ready' | 'unavailable'; detail: string | null }
export interface TrackingResult {
  type: 'tracking'; frame_id: number; timestamp: number; processing_ms: number;
  face: Landmark[]; pose: Landmark[]; face_confidence: number | null; pose_confidence: number | null;
  head_orientation: { pitch: number; yaw: number; roll: number } | null;
  person_count: number; primary_id: number | null;
  segmentation: { image: string; width: number; height: number } | null;
  face_geometry?:Record<string,unknown>|null;
  hands?:Landmark[][];
  coaching?:import('./presentation').CoachingFrame|null;
  models: { face: ModelStatus; pose: ModelStatus;hands?:ModelStatus };
}
export type ConnectionStatus = 'offline' | 'connecting' | 'connected' | 'reconnecting' | 'error';
