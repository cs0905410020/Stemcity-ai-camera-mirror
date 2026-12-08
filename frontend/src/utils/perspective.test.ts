import {expect,it} from 'vitest';
import {homography} from './perspective';
import type {Quad} from './overlay-transform';
it('maps all corners and produces projective interior positions for a trapezoid',()=>{
  const quad:Quad=[{x:10,y:20},{x:110,y:35},{x:90,y:150},{x:20,y:125}],map=homography(quad);
  for(const [i,[u,v]]of [[0,0],[1,0],[1,1],[0,1]].entries()){expect(map(u,v).x).toBeCloseTo(quad[i].x);expect(map(u,v).y).toBeCloseTo(quad[i].y);}
  const center=map(.5,.5);expect(center.x).toBeGreaterThan(20);expect(center.x).toBeLessThan(100);expect(center.y).toBeGreaterThan(35);
});
it('preserves exact affine placement for rectangular assets',()=>{
  const map=homography([{x:0,y:0},{x:100,y:0},{x:100,y:200},{x:0,y:200}]);expect(map(.25,.5)).toEqual({x:25,y:100});
});
