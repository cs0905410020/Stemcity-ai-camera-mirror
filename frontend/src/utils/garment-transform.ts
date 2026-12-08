import type { Landmark } from '@/types/tracking';
import type { ClothingItem, GarmentConfiguration, Point } from '@/types/clothing';
import { project } from './geometry';
export interface GarmentTransform { a: number; b: number; c: number; d: number; e: number; f: number }
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const usable = (p: Landmark | undefined, threshold = .6): p is Landmark => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 0) >= threshold && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;

/** Affine mapping from normalized garment coordinates to UNMIRRORED viewport.
 * Anchors, not category-specific branches, define alignment. Renderer mirrors once.
 */
export function garmentTransform(pose: Landmark[], item: ClothingItem, config: GarmentConfiguration, width: number, height: number, vw: number, vh: number): GarmentTransform | null {
  if (![11,12,23,24].every((i) => usable(pose[i])) || !vw || !vh) return null;
  const p = (i: number) => project(pose[i].x, pose[i].y, width, height, vw, vh, false);
  const left = p(11), right = p(12), shoulder = midpoint(left, right), hip = midpoint(p(23), p(24));
  const shoulderSpan = Math.hypot(left.x - right.x, left.y - right.y);
  const torsoSpan = Math.hypot(hip.x - shoulder.x, hip.y - shoulder.y);
  if (shoulderSpan < width * .055 || torsoSpan < height * .04 || Math.abs(pose[11].z - pose[12].z) > .45) return null;
  const anchors = item.anchors;
  const src = midpoint(anchors.left_shoulder, anchors.right_shoulder);
  const srcHip = midpoint(anchors.left_hip, anchors.right_hip);
  const sx = { x: anchors.left_shoulder.x - anchors.right_shoulder.x, y: anchors.left_shoulder.y - anchors.right_shoulder.y };
  const sy = { x: srcHip.x - src.x, y: srcHip.y - src.y };
  const determinant = sx.x * sy.y - sx.y * sy.x;
  if (Math.abs(determinant) < .01) return null;
  const ws = config.width * item.width_adjustment * item.default_scale;
  const hs = config.height * item.height_adjustment * item.default_scale;
  const tx = { x: (left.x - right.x) * ws, y: (left.y - right.y) * ws };
  const ty = { x: (hip.x - shoulder.x) * hs, y: (hip.y - shoulder.y) * hs };
  const a = (tx.x * sy.y - ty.x * sx.y) / determinant;
  const b = (tx.y * sy.y - ty.y * sx.y) / determinant;
  const c = (ty.x * sx.x - tx.x * sy.x) / determinant;
  const d = (ty.y * sx.x - tx.y * sy.x) / determinant;
  const offsetX = (config.offset.x + item.position_offset.x) * shoulderSpan;
  const offsetY = (config.offset.y + item.position_offset.y) * torsoSpan;
  // Positive horizontal adjustment moves right in the mirrored preview.
  return { a, b, c, d, e: shoulder.x - a * src.x - c * src.y - offsetX, f: shoulder.y - b * src.x - d * src.y + offsetY };
}

export function interpolateTransform(current: GarmentTransform | null, target: GarmentTransform, dt: number): GarmentTransform {
  if (!current || dt > 500) return target;
  const alpha = 1 - Math.exp(-Math.max(0, dt) / 45);
  return Object.fromEntries(Object.keys(target).map((key) => { const k = key as keyof GarmentTransform; return [k, current[k] + (target[k] - current[k]) * alpha]; })) as unknown as GarmentTransform;
}

export function bodyGuidance(pose: Landmark[], active: boolean, multiple = false): string | null {
  if (!active) return null;
  if (multiple) return 'Multiple people detected. Keep only the primary person in view.';
  if (!pose.length) return 'Body tracking lost. Face the camera.';
  if (![11,12].every((i) => usable(pose[i]))) return 'Keep your shoulders visible.';
  if (![23,24].every((i) => usable(pose[i]))) return 'Move slightly backward so your hips are visible.';
  const center = (pose[11].x + pose[12].x) / 2;
  if (center < .25 || center > .75) return 'Stand in the center.';
  const span = Math.abs(pose[11].x - pose[12].x);
  if (span > .65) return 'Move slightly backward.';
  if (span < .12) return 'Move slightly closer.';
  if (Math.abs(pose[11].z - pose[12].z) > .45) return 'Face the camera.';
  return null;
}
