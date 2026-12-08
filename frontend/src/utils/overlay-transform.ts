import type {Point} from '@/types/clothing';
import type {OverlayAsset,OverlayConfiguration} from '@/types/assets';
import type {Landmark} from '@/types/tracking';
import type {FaceAnchors} from './face-anchors';
import {usable} from './garment-transform';
export type Quad=[Point,Point,Point,Point];
const center=(a:Point,b:Point):Point=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function rectangle(c:Point,width:number,height:number,angle:number,skew=0):Quad {
  const x={x:Math.cos(angle),y:Math.sin(angle)},y={x:-x.y,y:x.x};
  return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v])=>({x:c.x+x.x*u*width+y.x*v*height*(1+u*skew),y:c.y+x.y*u*width+y.y*v*height*(1+u*skew)})) as Quad;
}
export class OverlayTransformEngine {
  calculate(item:OverlayAsset,c:OverlayConfiguration,face:FaceAnchors|null,pose:Landmark[],vw:number,vh:number,orientation:{yaw:number;pitch:number}|null):Quad[] {
    const kind=item.anchor_config.target;
    let origin:Point,width:number,height:number,angle:number,centers:Point[]|null=null;
    if(['neck','tie','bowtie'].includes(kind)){
      if(!usable(pose[11],item.anchor_config.minimum_confidence)||!usable(pose[12],item.anchor_config.minimum_confidence))return [];
      const left={x:pose[12].x*vw,y:pose[12].y*vh},right={x:pose[11].x*vw,y:pose[11].y*vh};
      width=Math.hypot(right.x-left.x,right.y-left.y);angle=Math.atan2(right.y-left.y,right.x-left.x);
      origin=center(left,right);height=width*(kind==='tie'?1.15:kind==='bowtie'?.25:.65);
      if(kind==='bowtie')width*=.35;
      origin={x:origin.x-Math.sin(angle)*height*.4,y:origin.y+Math.cos(angle)*height*.4};
    }else{
      if(!face||orientation&&(Math.abs(orientation.yaw)>item.rendering_config.max_yaw||Math.abs(orientation.pitch)>item.rendering_config.max_pitch))return [];
      angle=face.roll;width=face.width;height=face.height;
      if(kind==='hair'){origin={x:face.forehead.x+face.yAxis.x*height*.2,y:face.forehead.y+face.yAxis.y*height*.2};width*=1.5;height*=1.4;}
      else if(kind==='beard'){origin=center(face.lowerLip,face.chin);width*=.95;height*=.55;}
      else if(kind==='moustache'){origin={x:face.upperLip.x-face.yAxis.x*height*.035,y:face.upperLip.y-face.yAxis.y*height*.035};width*=.65;height*=.20;}
      else if(kind==='eyewear'){origin=center(face.eyeLeft,face.eyeRight);origin={x:origin.x*.9+face.noseBridge.x*.1,y:origin.y*.9+face.noseBridge.y*.1};width=Math.max(face.eyeDistance*2.15,face.width*.95);height=width*.40;}
      else if(kind==='ears'){if(!face.earLeft||!face.earRight)return [];centers=[face.earLeft,face.earRight].map((p)=>({x:p.x+face.yAxis.x*height*.18,y:p.y+face.yAxis.y*height*.18}));origin=centers[0];width*=.22;height*=.40;}
      else{origin={x:face.forehead.x-face.yAxis.x*height*.1,y:face.forehead.y-face.yAxis.y*height*.1};width*=1.45;height*=.7;}
    }
    const transform=item.transform_config;
    const offsetX=(transform.offset.x+c.offset.x)*width,offsetY=(transform.offset.y+c.offset.y)*height;
    width*=transform.width*c.width;height*=transform.height*c.height;
    angle+=(transform.rotation+c.rotation)*Math.PI/180;
    const skew=transform.perspective?Math.max(-.55,Math.min(.55,Math.sin((orientation?.yaw??0)*Math.PI/180)*.6)):0;
    return (centers??[origin]).map((p)=>rectangle({x:p.x-Math.cos(angle)*offsetX-Math.sin(angle)*offsetY,y:p.y-Math.sin(angle)*offsetX+Math.cos(angle)*offsetY},width,height,angle,skew));
  }
}
export const overlayTransformEngine=new OverlayTransformEngine();
export function interpolateQuad(previous:Quad|undefined,target:Quad,dt:number):Quad {
  if(!previous||dt>500)return target;
  const alpha=1-Math.exp(-Math.max(0,dt)/28);
  return target.map((p,i)=>({x:previous[i].x+(p.x-previous[i].x)*alpha,y:previous[i].y+(p.y-previous[i].y)*alpha})) as Quad;
}
