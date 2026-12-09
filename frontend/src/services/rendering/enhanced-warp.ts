import type { ClothingItem, GarmentConfiguration, Point } from '@/types/clothing';
import type { Landmark } from '@/types/tracking';
import type { GarmentTransform } from '@/utils/garment-transform';
import { usable } from '@/utils/garment-transform';
import { drawTriangle } from '@/utils/perspective';
export function bodyMeshPoint(u: number, v: number, transform: GarmentTransform, item: ClothingItem, config: GarmentConfiguration, pose: Landmark[], width: number, height: number): Point {
    const affine = (p: Point) => ({ x: transform.a * p.x + transform.c * p.y + transform.e, y: transform.b * p.x + transform.d * p.y + transform.f });
    const center = { x: (pose[11].x + pose[12].x) * width / 2, y: (pose[11].y + pose[12].y) * height / 2 };
    const anchors = [item.anchors.left_shoulder, item.anchors.right_shoulder, item.anchors.left_hip, item.anchors.right_hip], indices = [11, 12, 23, 24];
    const shoulderSpan = Math.hypot((pose[11].x - pose[12].x) * width, (pose[11].y - pose[12].y) * height), torsoSpan = Math.hypot(((pose[23].x + pose[24].x) / 2 - (pose[11].x + pose[12].x) / 2) * width, ((pose[23].y + pose[24].y) / 2 - (pose[11].y + pose[12].y) / 2) * height);
    const offsetX = -(config.offset.x + item.position_offset.x) * shoulderSpan, offsetY = (config.offset.y + item.position_offset.y) * torsoSpan;
    const p = { x: u, y: v };
    let total = 0, dx = 0, dy = 0;
    anchors.forEach((anchor, i) => { const point = pose[indices[i]], baseline = affine(anchor), weight = 1 / (Math.hypot(u - anchor.x, v - anchor.y) ** 2 + .008); const tx = center.x + (point.x * width - center.x) * config.width * item.width_adjustment * item.default_scale + offsetX, ty = center.y + (point.y * height - center.y) * config.height * item.height_adjustment * item.default_scale + offsetY; dx += (tx - baseline.x) * weight; dy += (ty - baseline.y) * weight; total += weight; });
    const original = affine(p);
    return { x: original.x + dx / total * .65, y: original.y + dy / total * .65 };
}
export function drawEnhancedGarment(ctx: CanvasRenderingContext2D, texture: HTMLCanvasElement, transform: GarmentTransform, item: ClothingItem, config: GarmentConfiguration, pose: Landmark[], width: number, height: number) {
    if (![11, 12, 23, 24].every(i => usable(pose[i])))
        return false;
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    const divisions = 8;
    const dest = (u: number, v: number) => bodyMeshPoint(u, v, transform, item, config, pose, width, height), src = (u: number, v: number) => ({ x: u * texture.width, y: v * texture.height });
    for (let y = 0; y < divisions; y++)
        for (let x = 0; x < divisions; x++) {
            const u = x / divisions, v = y / divisions, u1 = (x + 1) / divisions, v1 = (y + 1) / divisions;
            drawTriangle(ctx, texture, [src(u, v), src(u1, v), src(u1, v1)], [dest(u, v), dest(u1, v), dest(u1, v1)]);
            drawTriangle(ctx, texture, [src(u, v), src(u1, v1), src(u, v1)], [dest(u, v), dest(u1, v1), dest(u, v1)]);
        }
    ctx.restore();
    return true;
}
