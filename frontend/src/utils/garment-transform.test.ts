import { describe, expect, it } from 'vitest';
import { bodyGuidance, garmentTransform, interpolateTransform } from './garment-transform';
import { configuration, garment, torso } from './test-fixtures';
describe('data-driven garment transforms', () => {
  it('maps shoulder and hip anchors without category-specific positioning', () => {
    const t = garmentTransform(torso(), garment, configuration, 1000, 1000, 1000, 1000)!;
    expect(t.a*.3+t.c*.2+t.e).toBeCloseTo(300);
    expect(t.a*.7+t.c*.2+t.e).toBeCloseTo(700);
    expect(t.b*.5+t.d*.87+t.f).toBeCloseTo(800);
  });
  it('supports scaling and independent adjustment', () => {
    const base = garmentTransform(torso(),garment,configuration,1000,1000,1000,1000)!;
    const changed = garmentTransform(torso(),garment,{...configuration,width:1.2,height:.8},1000,1000,1000,1000)!;
    expect(changed.a).toBeCloseTo(base.a*1.2); expect(changed.d).toBeCloseTo(base.d*.8);
    const moved = garmentTransform(torso(),garment,{...configuration,offset:{x:.1,y:.1}},1000,1000,1000,1000)!;
    expect(moved.e).toBeCloseTo(base.e-40); expect(moved.f).toBeCloseTo(base.f+60);
  });
  it('rotates with shoulders and respects portrait letterboxing', () => {
    const points=torso(); points[11].y=.3;
    const t=garmentTransform(points,garment,configuration,1080,1920,1280,720)!;
    expect(t.b).toBeGreaterThan(0);
    const flat=garmentTransform(torso(),garment,configuration,1080,1920,1280,720)!;
    expect(flat.b*.5+flat.d*.2+flat.f).toBeCloseTo(777.75);
  });
  it('hides on missing hips, poor visibility, narrow side view or degenerate anchors', () => {
    const points=torso(); points[23].visibility=.2;
    expect(garmentTransform(points,garment,configuration,1000,1000,1000,1000)).toBeNull();
    expect(garmentTransform([],garment,configuration,1000,1000,1000,1000)).toBeNull();
    points[23].visibility=.95; points[11].z=.8;
    expect(garmentTransform(points,garment,configuration,1000,1000,1000,1000)).toBeNull();
  });
  it('interpolates without overshoot and resets on loss', () => {
    const target={a:100,b:0,c:0,d:100,e:10,f:20};
    expect(interpolateTransform(null,target,16)).toEqual(target);
    const between=interpolateTransform({...target,e:0},target,16);
    expect(between.e).toBeGreaterThan(0); expect(between.e).toBeLessThan(10);
  });
  it('guidance is absent for correct positioning and inactive cameras', () => {
    expect(bodyGuidance(torso(),true)).toBeNull(); expect(bodyGuidance([],false)).toBeNull();
    expect(bodyGuidance([],true)).toContain('lost'); expect(bodyGuidance(torso(),true,true)).toContain('Multiple');
  });
});
