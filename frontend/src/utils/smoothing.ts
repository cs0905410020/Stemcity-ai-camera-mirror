import type { Landmark, TrackingResult } from '@/types/tracking';

/** Time-based EMA with immediate invalidation; no stale/invented landmark hold. */
export class LandmarkSmoother {
  private previous: TrackingResult | null = null;
  reset() { this.previous = null; }
  push(result: TrackingResult): TrackingResult {
    const before = this.previous;
    const dt = before ? result.timestamp - before.timestamp : Infinity;
    if (!before || dt <= 0 || dt > 500 || before.primary_id !== result.primary_id) {
      this.previous = result;
      return result;
    }
    const smooth = (points: Landmark[], old: Landmark[]) => points.map((p, i) => {
      const prev = old[i];
      if (!prev || (p.visibility != null && p.visibility < .55) || (prev.visibility != null && prev.visibility < .55)) return p;
      // Faster movement shortens the filter time constant; still suppress small jitter.
      const motion=Math.hypot(p.x-prev.x,p.y-prev.y)/Math.max(dt,1)*1000;
      const alpha=1-Math.exp(-dt/(65/(1+motion*7)));
      return { ...p, x: prev.x + alpha * (p.x - prev.x), y: prev.y + alpha * (p.y - prev.y), z: prev.z + alpha * (p.z - prev.z) };
    });
    const next = { ...result, face: smooth(result.face, before.face), pose: smooth(result.pose, before.pose) };
    this.previous = next;
    return next;
  }
}
