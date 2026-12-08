// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {FaceOverlayRenderer} from './face-overlay-renderer';
import {VirtualOverlayRenderer} from './virtual-overlay-renderer';
import {GarmentRenderer} from './garment-renderer';
import {useOverlayStore} from '@/stores/overlays';
import {useTryOnStore} from '@/stores/tryon';
import {useMirror} from '@/stores/mirror';
import {faceFixture,overlayFixture} from '@/utils/face-fixtures';
import {result} from '@/utils/test-fixtures';
function context(){return {save:vi.fn(),restore:vi.fn(),translate:vi.fn(),scale:vi.fn(),transform:vi.fn(),drawImage:vi.fn(),beginPath:vi.fn(),closePath:vi.fn(),clip:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn(),rect:vi.fn(),clearRect:vi.fn()} as unknown as CanvasRenderingContext2D;}
function sample(){return {...result(performance.now()),face:faceFixture()};}
function texture(){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;return canvas;}
afterEach(()=>{vi.restoreAllMocks();useOverlayStore.getState().clear();useTryOnStore.getState().select(null);useMirror.setState({result:null,objectFit:'contain'});});
it('renders independent face/body styles in authored layer order and hides only invalid layers',async()=>{
  const store=useOverlayStore.getState();
  for(const [target,order]of [['hair',75],['beard',40],['moustache',45],['eyewear',50],['neck',30]] as const){const item=overlayFixture(target);item.rendering_config.order=order;if(target==='hair')item.background_path='/assets/face/back.svg';store.select(item);}
  const image=texture(),cache={prepareTinted:vi.fn().mockResolvedValue(image)} as unknown as GarmentRenderer;
  const renderer=new FaceOverlayRenderer(cache);await vi.waitFor(()=>expect(renderer.status().every((s)=>!s.loading)).toBe(true));
  const ctx=context(),data=sample();
  const layers=renderer.layers(ctx,data,1000,1000,performance.now(),true);
  expect(layers.map((l)=>l.order).sort((a,b)=>a-b)).toEqual([5,30,40,45,50,75]);layers.forEach((layer)=>layer.draw());expect(ctx.drawImage).toHaveBeenCalled();
  expect(renderer.unavailableForCapture(data,1000,1000,true)).toEqual([]);
  const noFace={...data,face:[]};expect(renderer.layers(ctx,noFace,1000,1000,performance.now(),true).map((l)=>l.order)).toEqual([30]);
  expect(renderer.unavailableForCapture(noFace,1000,1000,true)).toContain('Test hair');
  expect(renderer.layers(ctx,null,1000,1000,performance.now(),false)).toEqual([]);expect(renderer.status().some((s)=>s.aligned)).toBe(false);
  renderer.dispose();expect(renderer.status()).toEqual([]);
});
it('supports tinted frame/lens preparation and independent visibility',async()=>{
  const item=overlayFixture('eyewear');item.rendering_config.lens_path='/assets/face/lens.svg';useOverlayStore.getState().select(item);
  const ctx=context();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
  const cache={prepareTinted:vi.fn().mockResolvedValue(texture())} as unknown as GarmentRenderer;
  const renderer=new FaceOverlayRenderer(cache);await vi.waitFor(()=>expect(renderer.status()[0].loading).toBe(false));
  expect(cache.prepareTinted).toHaveBeenCalledWith('/assets/face/lens.svg','#83a4bc');
  useOverlayStore.getState().customize('eyewear',{visible:false});expect(renderer.layers(ctx,sample(),1000,1000,performance.now(),true)).toEqual([]);renderer.dispose();
});
it('combined capture uses the same active overlay layers and denies stale tracking',async()=>{
  useOverlayStore.getState().select(overlayFixture('hair'));useOverlayStore.getState().select(overlayFixture('beard'));
  vi.spyOn(GarmentRenderer.prototype,'prepareTinted').mockResolvedValue(texture());
  const ctx=context();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
  const engine=new VirtualOverlayRenderer();await vi.waitFor(()=>expect(engine.faces.status().every((s)=>!s.loading)).toBe(true));
  const now=performance.now(),data=sample();useMirror.setState({result:data,receivedAt:now});
  const video={videoWidth:1000,videoHeight:1000,readyState:2} as HTMLVideoElement;
  engine.render(ctx,video,1080,1920,now);vi.mocked(ctx.drawImage).mockClear();
  const captured=engine.capture(video);expect(captured.width).toBe(1000);expect(ctx.drawImage).toHaveBeenCalledTimes(3); // Camera + hair + beard; no UI/landmarks.
  useMirror.setState({result:null});expect(()=>engine.capture(video)).toThrow('required face/body');engine.dispose();
});
it('cover mode captures the visible camera crop and contain preserves the full image',()=>{
  const ctx=context();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx);
  const engine=new VirtualOverlayRenderer(),video={videoWidth:1280,videoHeight:720,readyState:2} as HTMLVideoElement;
  useMirror.setState({objectFit:'cover'});engine.render(ctx,video,1080,1920,performance.now());
  const crop=engine.capture(video);expect(crop.width).toBe(405);expect(crop.height).toBe(720);
  useMirror.setState({objectFit:'contain'});expect(engine.capture(video).width).toBe(1280);engine.dispose();
});
