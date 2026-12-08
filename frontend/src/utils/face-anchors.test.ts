import {expect,it} from 'vitest';
import {FacialAnchorEngine} from './face-anchors';
import {faceFixture} from './face-fixtures';
import {torso} from './test-fixtures';
it('extracts facial geometry and reliable pose ear anchors in native camera pixels',()=>{
  const geometry=new FacialAnchorEngine().calculate(faceFixture(),torso(),1000,1000)!;
  expect(geometry.width).toBeCloseTo(500);expect(geometry.height).toBeCloseTo(600);expect(geometry.eyeDistance).toBeCloseTo(220);
  expect(geometry.noseBridge).toEqual({x:500,y:390});expect(geometry.roll).toBe(0);expect(geometry.earLeft).not.toBeNull();
});
it('hides facial overlays for absent, invalid or offscreen required points',()=>{
  const engine=new FacialAnchorEngine();expect(engine.calculate([],[],1000,1000)).toBeNull();
  const face=faceFixture();face[33].x=-.1;expect(engine.calculate(face,[],1000,1000)).toBeNull();
  face[33].x=NaN;expect(engine.calculate(face,[],1000,1000)).toBeNull();
});
it('does not invent ears when reliable pose ears are absent',()=>{
  const face=new FacialAnchorEngine().calculate(faceFixture(),[],1000,1000)!;expect(face.earLeft).toBeNull();expect(face.earRight).toBeNull();
});
