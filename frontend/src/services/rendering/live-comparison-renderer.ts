import {VirtualOverlayRenderer} from './virtual-overlay-renderer';
import {GarmentRenderer} from './garment-renderer';
import {currentRenderSource,savedRenderSource} from './look-source';
import type {SavedLook} from '@/types/outfits';
export type LiveSide='current'|'original'|SavedLook;
export class LiveComparisonRenderer {
  private cache=new GarmentRenderer();private a:VirtualOverlayRenderer;private b:VirtualOverlayRenderer;
  private frame:HTMLCanvasElement|null=null;private left=document.createElement('canvas');private right=document.createElement('canvas');
  readonly canvas=document.createElement('canvas');frozen=false;divider=.5;private swapped=false;
  constructor(a:LiveSide='original',b:LiveSide='current'){this.a=this.engine(a);this.b=this.engine(b);}
  private engine(side:LiveSide){const source=side==='current'?{...currentRenderSource,cache:this.cache}:savedRenderSource(side==='original'?null:side,this.cache);return new VirtualOverlayRenderer(undefined,undefined,source);}
  setSides(a:LiveSide,b:LiveSide){this.a.dispose();this.b.dispose();this.a=this.engine(a);this.b=this.engine(b);this.frozen=false;}
  swap(){this.swapped=!this.swapped;this.composite();}
  render(video:HTMLVideoElement,now:number){
    if(this.frozen){this.composite();return;}
    if(video.readyState<2||!video.videoWidth)throw new Error('Start the camera for live comparison.');
    this.frame??=document.createElement('canvas');const frame=this.frame;
    if(frame.width!==video.videoWidth||frame.height!==video.videoHeight){frame.width=video.videoWidth;frame.height=video.videoHeight;for(const canvas of [this.left,this.right,this.canvas]){canvas.width=frame.width;canvas.height=frame.height;}}
    frame.getContext('2d')!.drawImage(video,0,0);
    const source=Object.assign(frame,{videoWidth:frame.width,videoHeight:frame.height,readyState:2}) as unknown as HTMLVideoElement;
    for(const [engine,canvas]of [[this.a,this.left],[this.b,this.right]] as const){const ctx=canvas.getContext('2d')!;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();ctx.translate(canvas.width,0);ctx.scale(-1,1);ctx.drawImage(frame,0,0);ctx.restore();engine.render(ctx,source,canvas.width,canvas.height,now);}
    this.composite();
  }
  private composite(){const ctx=this.canvas.getContext('2d');if(!ctx||!this.frame)return;const [left,right]=this.swapped?[this.right,this.left]:[this.left,this.right];ctx.clearRect(0,0,this.canvas.width,this.canvas.height);ctx.drawImage(left,0,0);ctx.save();ctx.beginPath();ctx.rect(this.canvas.width*this.divider,0,this.canvas.width*(1-this.divider),this.canvas.height);ctx.clip();ctx.drawImage(right,0,0);ctx.restore();}
  private validate(){if(!this.frame)throw new Error('No live comparison frame is available.');const source=this.frame as unknown as HTMLVideoElement;this.a.capture(source);this.b.capture(source);}
  freeze(){this.validate();this.frozen=true;}
  capture(){if(!this.frozen)this.validate();if(!this.frame)throw new Error('No live comparison frame is available.');const copy=document.createElement('canvas');copy.width=this.canvas.width;copy.height=this.canvas.height;copy.getContext('2d')!.drawImage(this.canvas,0,0);return copy;}
  dispose(){this.a.dispose();this.b.dispose();this.cache.dispose();this.frame=null;for(const c of [this.left,this.right,this.canvas]){c.width=0;c.height=0;}}
}
