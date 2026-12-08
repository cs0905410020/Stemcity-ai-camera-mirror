import {expect,it} from 'vitest';
import {overlayFixture,faceFixture} from './face-fixtures';
import {facialAnchorEngine} from './face-anchors';
import {OverlayTransformEngine} from './overlay-transform';
import {defaultOverlayConfiguration} from '@/stores/overlays';
import {torso} from './test-fixtures';
const engine=new OverlayTransformEngine();
const face=facialAnchorEngine.calculate(faceFixture(),torso(),1000,1000)!;
it('aligns hair, beard and moustache to independent facial anchors',()=>{
  const centers=['hair','beard','moustache'].map((kind)=>{const item=overlayFixture(kind as 'hair'|'beard'|'moustache');const quad=engine.calculate(item,defaultOverlayConfiguration(item),face,torso(),1000,1000,null)[0];return(quad[0].y+quad[2].y)/2;});
  expect(centers[0]).toBeLessThan(centers[2]);expect(centers[2]).toBeLessThan(centers[1]);
});
it('uses eye/nose positioning and perspective for eyewear during head yaw',()=>{
  const item=overlayFixture('eyewear');const c=defaultOverlayConfiguration(item);
  const flat=engine.calculate(item,c,face,[],1000,1000,{yaw:0,pitch:0})[0],turned=engine.calculate(item,c,face,[],1000,1000,{yaw:35,pitch:0})[0];
  expect((flat[0].x+flat[2].x)/2).toBeCloseTo(500);
  expect(turned[3].y-turned[0].y).not.toBeCloseTo(turned[2].y-turned[1].y);
  expect(engine.calculate(item,c,face,[],1000,1000,{yaw:70,pitch:0})).toEqual([]);
});
it('supports body accessories without face tracking and earrings only with ear anchors',()=>{
  const tie=overlayFixture('tie');expect(engine.calculate(tie,defaultOverlayConfiguration(tie),null,torso(),1000,1000,null)).toHaveLength(1);
  expect(engine.calculate(tie,defaultOverlayConfiguration(tie),null,[],1000,1000,null)).toEqual([]);
  const ears=overlayFixture('ears');expect(engine.calculate(ears,defaultOverlayConfiguration(ears),face,torso(),1000,1000,null)).toHaveLength(2);
  expect(engine.calculate(ears,defaultOverlayConfiguration(ears),{...face,earLeft:null},[],1000,1000,null)).toEqual([]);
});
it('applies size, rotation, and mirrored horizontal adjustments from metadata',()=>{
  const item=overlayFixture('hair'),c=defaultOverlayConfiguration(item),base=engine.calculate(item,c,face,[],1000,1000,null)[0];
  const moved=engine.calculate(item,{...c,width:1.2,offset:{x:.1,y:0},rotation:20},face,[],1000,1000,null)[0];
  expect(moved[0]).not.toEqual(base[0]);expect(moved[1].y).not.toBeCloseTo(moved[0].y);
});
