import { describe, expect, it } from 'vitest';
import { project } from './geometry';
describe('mirrored object-fit contain projection', () => {
  it('uses the same centered cover crop for video and overlays',()=>{
    expect(project(.5,.5,1080,1920,1280,720,true,'cover')).toEqual({x:540,y:960});
    expect(project(0,0,1080,1920,1280,720,true,'cover').x).toBeGreaterThan(1080);
  });
  it('mirrors x once', () => { expect(project(0, 0, 640, 480, 640, 480)).toEqual({ x: 640, y: 0 }); });
  it('accounts for portrait letterboxing', () => {
    expect(project(0.5, 0.5, 1080, 1920, 1280, 720)).toEqual({ x: 540, y: 960 });
    expect(project(1, 0, 1080, 1920, 1280, 720)).toEqual({ x: 0, y: 656.25 });
  });
  it('accounts for horizontal letterboxing', () => { expect(project(0, 0, 1000, 500, 500, 500)).toEqual({ x: 750, y: 0 }); });
});
