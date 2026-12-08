// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { GarmentRenderer, paintPattern } from './garment-renderer';
import { VirtualOverlayRenderer } from './virtual-overlay-renderer';
import { garment, configuration } from '@/utils/test-fixtures';
import { useTryOnStore } from '@/stores/tryon';
import { useMirror } from '@/stores/mirror';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();useTryOnStore.getState().select(null);});
function context() {
  const modes:string[]=[];
  const ctx={save:vi.fn(),restore:vi.fn(),translate:vi.fn(),scale:vi.fn(),transform:vi.fn(),drawImage:vi.fn(),fillRect:vi.fn(),beginPath:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn(),stroke:vi.fn(),arc:vi.fn(),fill:vi.fn(),rotate:vi.fn(),putImageData:vi.fn(),getImageData:()=>({data:new Uint8ClampedArray(16)}),fillStyle:'',strokeStyle:'',lineWidth:0,
    set globalCompositeOperation(value:string){modes.push(value);}};
  return {ctx:ctx as unknown as CanvasRenderingContext2D,modes};
}
it('preserves luminance via multiply, clips alpha with masks, and caches prepared assets',async()=>{
  const {ctx,modes}=context();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
  let images=0;
  class ImageStub {naturalWidth=32;naturalHeight=32;crossOrigin='';onload:(()=>void)|null=null;onerror:(()=>void)|null=null;constructor(){images++;}set src(_value:string){queueMicrotask(()=>this.onload?.());}}
  vi.stubGlobal('Image',ImageStub);
  const renderer=new GarmentRenderer();
  const texture=await renderer.prepare(garment,configuration);
  expect(modes).toContain('multiply');expect(modes).toContain('destination-in');expect(images).toBe(2);
  expect(await renderer.prepare(garment,configuration)).toBe(texture);
  await renderer.prepare(garment,{...configuration,color:'Blue',pattern:'Stripes'});expect(images).toBe(2);
  expect(ctx.stroke).toHaveBeenCalled();renderer.dispose();
});
it('mirrors a normalized garment exactly once at render time',()=>{
  const {ctx}=context();const canvas=document.createElement('canvas');
  const t={a:100,b:0,c:0,d:200,e:20,f:30};
  new GarmentRenderer().draw(ctx,canvas,t,640);
  expect(ctx.translate).toHaveBeenCalledWith(640,0);expect(ctx.scale).toHaveBeenCalledWith(-1,1);
  expect(ctx.transform).toHaveBeenCalledWith(100,0,0,200,20,30);expect(ctx.drawImage).toHaveBeenCalledWith(canvas,0,0,1,1);
});
it('renders each supported pattern and leaves solid untouched',()=>{
  const {ctx}=context();paintPattern(ctx,'Solid',64);expect(ctx.stroke).not.toHaveBeenCalled();
  for(const pattern of ['Stripes','Checks','Dotted','Printed']) paintPattern(ctx,pattern,64);
  expect(ctx.stroke).toHaveBeenCalled();expect(ctx.arc).toHaveBeenCalled();expect(ctx.rotate).toHaveBeenCalled();
});
it('capture composes mirrored video without any UI or diagnostics and rejects missing tracking',()=>{
  const {ctx}=context();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
  const video={videoWidth:640,videoHeight:480,readyState:2} as HTMLVideoElement;
  const engine=new VirtualOverlayRenderer();const canvas=engine.capture(video);
  expect(canvas.width).toBe(640);expect(canvas.height).toBe(480);
  expect(ctx.drawImage).toHaveBeenCalledTimes(1);expect(ctx.drawImage).toHaveBeenCalledWith(video,0,0);
  expect(ctx.scale).toHaveBeenCalledWith(-1,1);
  // A configuration with no visible torso must never capture a misleading outfit.
  useTryOnStore.setState({selected:garment,configuration,assetLoading:false});useMirror.setState({result:null});
  expect(()=>engine.capture(video)).toThrow('shoulders and hips');engine.dispose();
});
