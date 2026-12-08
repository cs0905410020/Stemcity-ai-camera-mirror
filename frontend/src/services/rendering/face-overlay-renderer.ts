import {currentRenderSource,type RenderSource} from './look-source';
import {facialAnchorEngine,type FacialAnchorEngine} from '@/utils/face-anchors';
import {overlayTransformEngine,interpolateQuad,type OverlayTransformEngine,type Quad} from '@/utils/overlay-transform';
import {homography,drawTriangle} from '@/utils/perspective';
import type {SelectedOverlay,OverlaySlot} from '@/types/assets';
import type {TrackingResult} from '@/types/tracking';
import type {GarmentRenderer} from './garment-renderer';
export interface FaceTools {anchors:FacialAnchorEngine;transforms:OverlayTransformEngine}
interface Prepared {key:string;selection:SelectedOverlay;texture:HTMLCanvasElement|null;background:HTMLCanvasElement|null;quads:Quad[];last:number;error:string|null}
export interface RenderLayer {order:number;draw:()=>void}
export class FaceOverlayRenderer {
  private states=new Map<OverlaySlot,Prepared>();private unsubscribe:()=>void;private disposed=false;
  private rearCanvas:HTMLCanvasElement|null=null;
  private primary:number|null|undefined=undefined;
  constructor(private cache:GarmentRenderer,private tools:FaceTools={anchors:facialAnchorEngine,transforms:overlayTransformEngine},private source:RenderSource=currentRenderSource){
    this.unsubscribe=this.source.subscribeOverlays(()=>this.prepare());this.prepare();
  }
  private prepare(){
    const selected=this.source.overlays();
    for(const slot of this.states.keys())if(!selected[slot])this.states.delete(slot);
    for(const [name,selection]of Object.entries(selected)){
      const slot=name as OverlaySlot,{item,configuration:c}=selection;
      const key=`${item.kind}:${item.id}:${c.color}:${c.lens_color}:${c.lens_opacity}`;
      const old=this.states.get(slot);if(old?.key===key&&!old.error){old.selection=selection;continue;}
      const state:Prepared={key,selection,texture:null,background:null,quads:[],last:0,error:null};this.states.set(slot,state);
      this.source.overlayStatus(slot,true);
      const front=this.cache.prepareTinted(item.foreground_path||item.asset_path,c.color,item.color_mask_path);
      const background=item.background_path?this.cache.prepareTinted(item.background_path,c.color):Promise.resolve(null);
      const lens=item.rendering_config.lens_path?this.cache.prepareTinted(item.rendering_config.lens_path,c.lens_color):Promise.resolve(null);
      Promise.all([front,background,lens]).then(([texture,back,glass])=>{
        if(this.disposed||this.states.get(slot)!==state)return;
        if(glass){const composite=document.createElement('canvas');composite.width=texture.width;composite.height=texture.height;const ctx=composite.getContext('2d');if(!ctx)throw new Error('Lens canvas unavailable');ctx.globalAlpha=c.lens_opacity;ctx.drawImage(glass,0,0,composite.width,composite.height);ctx.globalAlpha=1;ctx.drawImage(texture,0,0);state.texture=composite;}else state.texture=texture;
        state.background=back;
        this.source.overlayStatus(slot,false);
      }).catch((error:unknown)=>{if(this.states.get(slot)===state){state.error=error instanceof Error?error.message:'Asset preparation failed';this.source.overlayStatus(slot,false,state.error);}});
    }
  }
  layers(ctx:CanvasRenderingContext2D,result:TrackingResult|null,vw:number,vh:number,now:number,fresh:boolean,mask:HTMLCanvasElement|null=null):RenderLayer[]{
    if(this.primary!==result?.primary_id){for(const state of this.states.values())state.quads=[];this.primary=result?.primary_id;}
    const face=result?this.tools.anchors.calculate(result.face,result.pose,vw,vh):null;
    const layers:RenderLayer[]=[];
    for(const state of this.states.values()){
      const {item,configuration:c}=state.selection;
      const targets=fresh&&c.visible?this.tools.transforms.calculate(item,c,face,result?.pose??[],vw,vh,result?.head_orientation??null):[];
      // Sudden jumps are reacquisition, not an invitation to animate across faces.
      if(!targets.length||!state.texture){state.quads=[];state.last=now;continue;}
      if(state.quads[0]&&Math.hypot(state.quads[0][0].x-targets[0][0].x,state.quads[0][0].y-targets[0][0].y)>vw*.25)state.quads=[];
      state.quads=targets.map((q,i)=>interpolateQuad(state.quads[i],q,now-state.last));state.last=now;
      const draw=(image:HTMLCanvasElement)=>()=>{for(const quad of state.quads)this.draw(ctx,image,quad,item.transform_config.perspective,vw,item.anchor_config);};
      if(state.background)layers.push({order:item.rendering_config.background_order,draw:()=>this.drawBackground(ctx,state,mask,vw,vh)});
      layers.push({order:item.rendering_config.order,draw:draw(state.texture)});
    }
    return layers;
  }
  drawCurrent(ctx:CanvasRenderingContext2D,vw:number,now:number,fresh:boolean,mask:HTMLCanvasElement|null=null,vh=0):RenderLayer[]{
    if(!fresh)return [];
    const layers:RenderLayer[]=[];
    for(const state of this.states.values()){
      const {item,configuration}=state.selection;
      if(!configuration.visible||!state.texture||!state.quads.length||now-state.last>700)continue;
      const draw=(image:HTMLCanvasElement)=>()=>{for(const quad of state.quads)this.draw(ctx,image,quad,item.transform_config.perspective,vw,item.anchor_config);};
      if(state.background)layers.push({order:item.rendering_config.background_order,draw:()=>this.drawBackground(ctx,state,mask,vw,vh)});
      layers.push({order:item.rendering_config.order,draw:draw(state.texture)});
    }
    return layers;
  }
  private drawBackground(ctx:CanvasRenderingContext2D,state:Prepared,mask:HTMLCanvasElement|null,vw:number,vh:number){
    const item=state.selection.item;
    if(!state.background)return;
    if(!mask||!vh||item.rendering_config.occlusion!=='person-cutout'){
      for(const quad of state.quads)this.draw(ctx,state.background,quad,item.transform_config.perspective,vw,item.anchor_config);return;
    }
    this.rearCanvas??=document.createElement('canvas');const canvas=this.rearCanvas;
    if(canvas.width!==vw||canvas.height!==vh){canvas.width=vw;canvas.height=vh;}
    const rear=canvas.getContext('2d');if(!rear)return;
    rear.clearRect(0,0,vw,vh);rear.globalCompositeOperation='source-over';
    for(const quad of state.quads)this.draw(rear,state.background,quad,item.transform_config.perspective,vw,item.anchor_config);
    rear.save();rear.globalCompositeOperation='destination-out';rear.translate(vw,0);rear.scale(-1,1);rear.drawImage(mask,0,0,vw,vh);rear.restore();
    ctx.drawImage(canvas,0,0);
  }
  private draw(ctx:CanvasRenderingContext2D,image:HTMLCanvasElement,quad:Quad,perspective:boolean,width:number,anchors:SelectedOverlay['item']['anchor_config']){
    const map=homography(quad),sx=anchors.extent.x-anchors.origin.x,sy=anchors.extent.y-anchors.origin.y;
    if(sx<=0||sy<=0)return;
    const at=(u:number,v:number)=>map((u-anchors.origin.x)/sx,(v-anchors.origin.y)/sy);
    ctx.save();ctx.translate(width,0);ctx.scale(-1,1);
    if(!perspective){const a=at(0,0),b=at(1,0),d=at(0,1);ctx.transform(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y,a.x,a.y);ctx.drawImage(image,0,0,1,1);}
    else{
      for(let x=0;x<12;x++)for(let y=0;y<4;y++){
        const a={x:x/12,y:y/4},b={x:(x+1)/12,y:y/4},c={x:(x+1)/12,y:(y+1)/4},d={x:x/12,y:(y+1)/4};
        for(const tri of [[a,b,c],[a,c,d]])drawTriangle(ctx,image,tri.map((p)=>({x:p.x*image.width,y:p.y*image.height})) as [typeof a,typeof a,typeof a],tri.map((p)=>at(p.x,p.y)) as [typeof a,typeof a,typeof a]);
      }
    }
    ctx.restore();
  }
  status(){return [...this.states.entries()].map(([slot,state])=>({slot,name:state.selection.item.name,loading:!state.texture&&!state.error,error:state.error,aligned:state.quads.length>0,visible:state.selection.configuration.visible}));}
  invalidate(){for(const state of this.states.values())state.quads=[];this.primary=undefined;}
  unavailableForCapture(result:TrackingResult|null,vw:number,vh:number,fresh:boolean):string[]{
    const face=result?this.tools.anchors.calculate(result.face,result.pose,vw,vh):null;
    return [...this.states.values()].filter((state)=>state.selection.configuration.visible&&(!fresh||!state.texture||state.error||!state.quads.length||!this.tools.transforms.calculate(state.selection.item,state.selection.configuration,face,result?.pose??[],vw,vh,result?.head_orientation??null).length)).map((state)=>state.selection.item.name);
  }
  dispose(){this.disposed=true;this.unsubscribe();this.states.clear();this.rearCanvas=null;}
}
// Category renderers use the same tested transform/rasterization implementation.
export {FaceOverlayRenderer as HairstyleRenderer,FaceOverlayRenderer as GroomingRenderer,FaceOverlayRenderer as EyewearRenderer,FaceOverlayRenderer as AccessoryRenderer};
