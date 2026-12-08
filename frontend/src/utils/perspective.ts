import type {Point} from '@/types/clothing';
import type {Quad} from './overlay-transform';
/** Projective square-to-quadrilateral mapping, independent of display mirroring. */
export function homography(quad:Quad):(u:number,v:number)=>Point {
  const [p0,p1,p2,p3]=quad;
  const dx1=p1.x-p2.x,dx2=p3.x-p2.x,dx3=p0.x-p1.x+p2.x-p3.x;
  const dy1=p1.y-p2.y,dy2=p3.y-p2.y,dy3=p0.y-p1.y+p2.y-p3.y;
  const determinant=dx1*dy2-dx2*dy1;
  const g=Math.abs(determinant)<1e-8?0:(dx3*dy2-dx2*dy3)/determinant;
  const h=Math.abs(determinant)<1e-8?0:(dx1*dy3-dx3*dy1)/determinant;
  const a=p1.x-p0.x+g*p1.x,b=p3.x-p0.x+h*p3.x,c=p0.x;
  const d=p1.y-p0.y+g*p1.y,e=p3.y-p0.y+h*p3.y,f=p0.y;
  return(u,v)=>{const w=g*u+h*v+1;return{x:(a*u+b*v+c)/w,y:(d*u+e*v+f)/w};};
}
export function drawTriangle(ctx:CanvasRenderingContext2D,image:CanvasImageSource,src:[Point,Point,Point],dest:[Point,Point,Point]) {
  const [s0,s1,s2]=src,[d0,d1,d2]=dest;
  const x1=s1.x-s0.x,y1=s1.y-s0.y,x2=s2.x-s0.x,y2=s2.y-s0.y,den=x1*y2-x2*y1;
  if(Math.abs(den)<1e-8)return;
  const a=((d1.x-d0.x)*y2-(d2.x-d0.x)*y1)/den,b=((d1.y-d0.y)*y2-(d2.y-d0.y)*y1)/den;
  const c=((d2.x-d0.x)*x1-(d1.x-d0.x)*x2)/den,d=((d2.y-d0.y)*x1-(d1.y-d0.y)*x2)/den;
  ctx.save();ctx.beginPath();ctx.moveTo(d0.x,d0.y);ctx.lineTo(d1.x,d1.y);ctx.lineTo(d2.x,d2.y);ctx.closePath();ctx.clip();
  ctx.transform(a,b,c,d,d0.x-a*s0.x-c*s0.y,d0.y-b*s0.x-d*s0.y);ctx.drawImage(image,0,0);ctx.restore();
}
