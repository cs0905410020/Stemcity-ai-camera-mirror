/** The video and canvas share object-fit: contain; mirror exactly once. */
export function project(x: number, y: number, width: number, height: number, videoWidth: number, videoHeight: number, mirrored = true,fit:'contain'|'cover'='contain') {
  const scale = fit==='cover'?Math.max(width/videoWidth,height/videoHeight):Math.min(width / videoWidth, height / videoHeight);
  const w = videoWidth * scale, h = videoHeight * scale;
  return { x: (width - w) / 2 + (mirrored ? 1 - x : x) * w, y: (height - h) / 2 + y * h };
}
export const POSE_CONNECTIONS = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
