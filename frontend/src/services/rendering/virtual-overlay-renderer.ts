import { GarmentRenderer } from './garment-renderer';
import { garmentTransform, interpolateTransform, usable, type GarmentTransform } from '@/utils/garment-transform';
import { useMirror } from '@/stores/mirror';
import {currentRenderSource,type RenderSource} from './look-source';
import type { TrackingResult } from '@/types/tracking';
import {FaceOverlayRenderer,type FaceTools,type RenderLayer} from './face-overlay-renderer';
import {diagnosticMeasurements} from '@/services/diagnostics';
import {useTryOnStore} from '@/stores/tryon';
import {drawEnhancedGarment} from './enhanced-warp';

/** One render/capture engine; never a second tracking pipeline. */
export class VirtualOverlayRenderer {
  readonly garments:GarmentRenderer;
  readonly faces:FaceOverlayRenderer;
  private viewport={width:0,height:0};
  private texture: HTMLCanvasElement | null = null;
  private baseTexture:HTMLCanvasElement|null=null;private baseKey='';private baseReady=true;
  private transform: GarmentTransform | null = null;
  private key = ''; private primary: number | null = null; private lastTime = 0; private disposed = false;
  private mask: HTMLCanvasElement | null = null; private maskFrame = -1; private maskVersion = 0;
  private limbLayer: HTMLCanvasElement | null = null;
  private lightingCanvas:HTMLCanvasElement|null=null;private lightingAt=0;private brightness=1;
  private unsubscribe: () => void;
  constructor(private readonly calculateTransform: typeof garmentTransform = garmentTransform,faceTools?:FaceTools,private source:RenderSource=currentRenderSource) {
    this.garments=source.cache??new GarmentRenderer();
    this.faces=new FaceOverlayRenderer(this.garments,faceTools,source);
    this.unsubscribe = source.subscribe(() => this.prepare());
    this.prepare();
  }
  private prepare() {
    const base=this.source.clothing().baseLayer;
    const baseKey=base?`${base.item.id}:${base.configuration.color}:${base.configuration.pattern}`:'';
    if(baseKey!==this.baseKey){this.baseKey=baseKey;this.baseTexture=null;this.baseReady=!base;if(base)this.garments.prepare(base.item,base.configuration).then(texture=>{if(!this.disposed&&this.baseKey===baseKey){this.baseTexture=texture;this.baseReady=true;}}).catch(()=>{this.baseReady=false;});}
    const { selected, configuration } = this.source.clothing();
    const setAssetStatus=this.source.status;
    if (!selected || !configuration) { this.key = ''; this.texture = null; this.transform = null; return; }
    const key = `${selected.id}:${configuration.color}:${configuration.pattern}`;
    if (this.key === key) return;
    this.key = key; this.texture = null;
    setAssetStatus(true);
    this.garments.prepare(selected, configuration).then((texture) => {
      if (this.disposed || this.key !== key) return;
      this.texture = texture; setAssetStatus(false);
    }).catch((error: unknown) => {
      if (!this.disposed && this.key === key) setAssetStatus(false, error instanceof Error ? error.message : 'Garment loading failed');
    });
  }
  private prepareMask(result: TrackingResult | null) {
    if (this.maskFrame === result?.frame_id) return;
    this.maskFrame = result?.frame_id ?? -1; this.mask = null;
    const version = ++this.maskVersion;
    if (!result?.segmentation) return;
    const metadata = result.segmentation;
    const image = new Image();
    image.onload = () => {
      if (this.disposed || version !== this.maskVersion) return;
      const canvas = document.createElement('canvas'); canvas.width = metadata.width; canvas.height = metadata.height;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < data.data.length; i += 4) data.data[i + 3] = data.data[i];
      ctx.putImageData(data, 0, 0); this.mask = canvas;
    };
    image.src = `data:image/png;base64,${metadata.image}`;
  }
  private isFresh(now: number) {
    const { result, receivedAt } = useMirror.getState();
    return !!result && now - receivedAt < 700 && now - result.timestamp < 1200;
  }
  render(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number, now: number) {
    const { selected, configuration } = this.source.clothing();
    const { result } = useMirror.getState();
    this.prepareMask(result);
    const target = selected && configuration && this.isFresh(now) ? this.calculateTransform(result!.pose, selected, configuration, video.videoWidth, video.videoHeight, video.videoWidth, video.videoHeight) : null;
    if (!target || !this.texture) this.transform=null;
    else {
      if (this.primary !== result!.primary_id) { this.transform = null; this.primary = result!.primary_id; }
      this.transform = interpolateTransform(this.transform, target, now - this.lastTime);
    }
    this.lastTime = now;this.viewport={width,height};
    const scale = useMirror.getState().objectFit==='cover'?Math.max(width/video.videoWidth,height/video.videoHeight):Math.min(width/video.videoWidth,height/video.videoHeight);
    ctx.save();
    ctx.translate((width - video.videoWidth * scale) / 2, (height - video.videoHeight * scale) / 2); ctx.scale(scale, scale);
    ctx.beginPath(); ctx.rect(0, 0, video.videoWidth, video.videoHeight); ctx.clip();
    const started=performance.now();
    const faceLayers=this.faces.layers(ctx,result,video.videoWidth,video.videoHeight,now,this.isFresh(now),result&&now-result.timestamp<250?this.mask:null);
    this.drawLayers(ctx, video, now,faceLayers); ctx.restore();
    diagnosticMeasurements.recordRender(performance.now()-started);
  }
  private drawLayers(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, now: number,faceLayers?:RenderLayer[]) {
    const result=useMirror.getState().result;
    const layers=faceLayers??this.faces.drawCurrent(ctx,video.videoWidth,now,this.isFresh(now),result&&now-result.timestamp<250?this.mask:null,video.videoHeight);
    const current=this.source.clothing(),base=current.baseLayer;
    if(base&&this.baseTexture&&current.selected&&['blazer','jacket'].includes(current.selected.category)&&this.isFresh(now)){
      const transform=this.calculateTransform(result?.pose??[],base.item,base.configuration,video.videoWidth,video.videoHeight,video.videoWidth,video.videoHeight);
      if(transform)layers.push({order:19,draw:()=>this.garments.draw(ctx,this.baseTexture!,transform,video.videoWidth)});
    }
    if(this.transform&&this.texture&&this.isFresh(now))layers.push({order:20,draw:()=>{
      const s=useTryOnStore.getState(),current=this.source.clothing();ctx.save();
      if(s.renderingMode==='enhanced'&&s.lightingAdaptation){
        if(now-this.lightingAt>750){this.lightingAt=now;this.lightingCanvas??=document.createElement('canvas');this.lightingCanvas.width=24;this.lightingCanvas.height=24;const light=this.lightingCanvas.getContext('2d',{willReadFrequently:true});if(light){try{light.drawImage(video,0,0,24,24);const pixels=light.getImageData(0,0,24,24).data;let luminance=0;for(let i=0;i<pixels.length;i+=4)luminance+=pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;this.brightness=Math.max(.8,Math.min(1.12,(luminance/(24*24))/135));}catch{this.brightness=1;}}}ctx.filter=`brightness(${this.brightness})`;
      }
      if(s.renderingMode!=='enhanced'||!current.selected||!current.configuration||!drawEnhancedGarment(ctx,this.texture!,this.transform!,current.selected,current.configuration,result?.pose??[],video.videoWidth,video.videoHeight))this.garments.draw(ctx,this.texture!,this.transform!,video.videoWidth);
      ctx.restore();
    }});
    layers.push({order:90,draw:()=>this.drawOcclusion(ctx,video,now)});
    layers.sort((a,b)=>a.order-b.order).forEach((layer)=>layer.draw());
  }
  private drawOcclusion(ctx:CanvasRenderingContext2D,video:HTMLVideoElement,now:number){
    const { occlusion, result } = useMirror.getState();
    if (!occlusion || !this.mask || !result || now - result.timestamp > 250) return;
    // Segmentation is person/background, NOT arm segmentation. Restrict restoration
    // to highly visible forearm/hand capsules intersected with the primary mask.
    const pose = result.pose;
    if (!usable(pose[11], .8) || !usable(pose[12], .8)) return;
    const width = video.videoWidth, height = video.videoHeight;
    this.limbLayer ??= document.createElement('canvas');
    const layer = this.limbLayer;
    if (layer.width !== width || layer.height !== height) { layer.width = width; layer.height = height; }
    const lc = layer.getContext('2d'); if (!lc) return;
    lc.clearRect(0, 0, width, height); lc.globalCompositeOperation = 'source-over';
    lc.strokeStyle = '#fff'; lc.lineCap = 'round';
    lc.lineWidth = Math.hypot((pose[11].x - pose[12].x) * width, (pose[11].y - pose[12].y) * height) * .15;
    for (const [a, b] of [[13,15],[14,16],[15,19],[16,20]]) if (usable(pose[a], .85) && usable(pose[b], .85)) {
      lc.beginPath(); lc.moveTo(pose[a].x * width, pose[a].y * height); lc.lineTo(pose[b].x * width, pose[b].y * height); lc.stroke();
    }
    lc.globalCompositeOperation = 'destination-in'; lc.drawImage(this.mask, 0, 0, width, height);
    lc.globalCompositeOperation = 'source-in'; lc.drawImage(video, 0, 0, width, height);
    lc.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(width, 0); ctx.scale(-1, 1); ctx.drawImage(layer, 0, 0); ctx.restore();
  }
  drawComposite(ctx:CanvasRenderingContext2D,video:HTMLVideoElement){
    ctx.save();ctx.translate(video.videoWidth,0);ctx.scale(-1,1);ctx.drawImage(video,0,0);ctx.restore();this.drawLayers(ctx,video,performance.now());
  }
  capture(video: HTMLVideoElement): HTMLCanvasElement {
    if(!this.baseReady)throw new Error('Wait for the base clothing layer to load.');
    if (video.readyState < 2 || !video.videoWidth) throw new Error('Start your camera before capturing an outfit.');
    const { selected, assetLoading, assetError } = this.source.clothing();
    if (selected && (assetLoading || assetError || !this.transform || !this.isFresh(performance.now()))) throw new Error('Wait for the garment to load and keep your shoulders and hips visible before capturing.');
    const unavailable=this.faces.unavailableForCapture(useMirror.getState().result,video.videoWidth,video.videoHeight,this.isFresh(performance.now()));
    if(unavailable.length)throw new Error(`Keep required face/body anchors visible or remove: ${unavailable.join(', ')}`);
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Capture is unavailable in this browser.');
    ctx.save(); ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0); ctx.restore();
    this.drawLayers(ctx, video, performance.now());
    if(useMirror.getState().objectFit==='cover'&&this.viewport.width&&this.viewport.height){
      const scale=Math.max(this.viewport.width/canvas.width,this.viewport.height/canvas.height);
      const crop=document.createElement('canvas');crop.width=Math.round(this.viewport.width/scale);crop.height=Math.round(this.viewport.height/scale);
      const cropped=crop.getContext('2d');if(!cropped)throw new Error('Capture unavailable');
      cropped.drawImage(canvas,(canvas.width-crop.width)/2,(canvas.height-crop.height)/2,crop.width,crop.height,0,0,crop.width,crop.height);return crop;
    }
    return canvas;
  }
  capturePair(video:HTMLVideoElement){
    if(video.readyState<2||!video.videoWidth)throw new Error('Start the camera before capturing.');
    const frame=Object.assign(document.createElement('canvas'),{width:video.videoWidth,height:video.videoHeight,videoWidth:video.videoWidth,videoHeight:video.videoHeight,readyState:2});
    const fc=frame.getContext('2d');if(!fc)throw new Error('Capture unavailable');fc.drawImage(video,0,0);
    const source=frame as unknown as HTMLVideoElement;
    const previousViewport=this.viewport;
    const scratch=document.createElement('canvas');scratch.width=video.videoWidth;scratch.height=video.videoHeight;const sc=scratch.getContext('2d');
    if(!sc)throw new Error('Capture unavailable');this.render(sc,source,scratch.width,scratch.height,performance.now());this.viewport=previousViewport;
    const customized=this.capture(source);
    const base=document.createElement('canvas');base.width=video.videoWidth;base.height=video.videoHeight;const ctx=base.getContext('2d');if(!ctx)throw new Error('Capture unavailable');ctx.translate(base.width,0);ctx.scale(-1,1);ctx.drawImage(frame,0,0);
    if(customized.width!==base.width||customized.height!==base.height){const crop=document.createElement('canvas');crop.width=customized.width;crop.height=customized.height;crop.getContext('2d')!.drawImage(base,(base.width-crop.width)/2,(base.height-crop.height)/2,crop.width,crop.height,0,0,crop.width,crop.height);return {customized,original:crop};}
    return {customized,original:base};
  }
  invalidate(){this.transform=null;this.maskVersion++;this.mask=null;this.maskFrame=-1;this.faces.invalidate();}
  dispose() { this.disposed = true; this.maskVersion++; this.unsubscribe(); this.faces.dispose();if(!this.source.cache)this.garments.dispose(); this.texture = null; this.mask = null; this.limbLayer = null; }
}
