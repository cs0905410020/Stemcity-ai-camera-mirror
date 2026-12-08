import type {Landmark} from '@/types/tracking';
import type {Point} from '@/types/clothing';
export interface FaceAnchors {
  forehead:Point;chin:Point;noseBridge:Point;noseTip:Point;upperLip:Point;lowerLip:Point;mouth:Point;
  eyeLeft:Point;eyeRight:Point;browLeft:Point;browRight:Point;templeLeft:Point;templeRight:Point;
  cheekLeft:Point;cheekRight:Point;jawLeft:Point;jawRight:Point;
  earLeft:Point|null;earRight:Point|null;contour:Point[];
  width:number;height:number;eyeDistance:number;roll:number;xAxis:Point;yAxis:Point;
}
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
export class FacialAnchorEngine {
  calculate(face:Landmark[],pose:Landmark[],width:number,height:number):FaceAnchors|null {
    const required=[10,152,33,133,263,362,168,1,234,454,13,14,61,291,70,300,93,323,172,397];
    if (!width||!height||face.length<455||required.some((i)=>!face[i]||!Number.isFinite(face[i].x)||!Number.isFinite(face[i].y)||face[i].x<0||face[i].x>1||face[i].y<0||face[i].y>1))return null;
    const p=(i:number)=>({x:face[i].x*width,y:face[i].y*height});
    const eyeLeft=midpoint(p(33),p(133)),eyeRight=midpoint(p(263),p(362));
    const distance=Math.hypot(eyeRight.x-eyeLeft.x,eyeRight.y-eyeLeft.y);
    const fw=Math.hypot(p(454).x-p(234).x,p(454).y-p(234).y),fh=Math.hypot(p(152).x-p(10).x,p(152).y-p(10).y);
    if(distance<8||fw<20||fh<25||distance/fw<.18)return null;
    const xAxis={x:(eyeRight.x-eyeLeft.x)/distance,y:(eyeRight.y-eyeLeft.y)/distance};
    const yAxis={x:-xAxis.y,y:xAxis.x};
    const ears=[7,8].map((i)=>pose[i]&&(pose[i].visibility??0)>.8&&pose[i].x>=0&&pose[i].x<=1&&pose[i].y>=0&&pose[i].y<=1?{x:pose[i].x*width,y:pose[i].y*height}:null).filter((v):v is Point=>v!==null).sort((a,b)=>a.x-b.x);
    return {forehead:p(10),chin:p(152),noseBridge:p(168),noseTip:p(1),upperLip:p(13),lowerLip:p(14),mouth:midpoint(p(61),p(291)),eyeLeft,eyeRight,browLeft:p(70),browRight:p(300),templeLeft:p(234),templeRight:p(454),cheekLeft:p(93),cheekRight:p(323),jawLeft:p(172),jawRight:p(397),earLeft:ears.length===2?ears[0]:null,earRight:ears.length===2?ears[1]:null,contour:[10,338,297,454,397,152,172,234,67,109].map(p),width:fw,height:fh,eyeDistance:distance,roll:Math.atan2(xAxis.y,xAxis.x),xAxis,yAxis};
  }
}
export const facialAnchorEngine=new FacialAnchorEngine();
