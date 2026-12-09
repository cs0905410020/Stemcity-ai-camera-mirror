import type {SavedLook,ComparisonMode} from '@/types/outfits';
export function imageFromUrl(url:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Captured image could not be decoded.'));image.src=url;});}
export function containImage(ctx:CanvasRenderingContext2D,image:CanvasImageSource,iw:number,ih:number,x:number,y:number,w:number,h:number){const scale=Math.min(w/iw,h/ih);ctx.drawImage(image,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale);}
export async function exportComparison(looks:SavedLook[],mode:ComparisonMode,divider=.5){
  if(mode==='slider'){
    const look=looks[0];if(!look?.originalUrl)throw new Error('This look has no same-frame original capture.');
    const [before,after]=await Promise.all([imageFromUrl(look.originalUrl),imageFromUrl(look.url)]);
    const canvas=document.createElement('canvas');canvas.width=look.width;canvas.height=look.height;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#101412';ctx.fillRect(0,0,canvas.width,canvas.height);containImage(ctx,before,before.naturalWidth,before.naturalHeight,0,0,canvas.width,canvas.height);ctx.save();ctx.beginPath();ctx.rect(canvas.width*divider,0,canvas.width*(1-divider),canvas.height);ctx.clip();containImage(ctx,after,after.naturalWidth,after.naturalHeight,0,0,canvas.width,canvas.height);ctx.restore();return canvas;
  }
  if(looks.length<2)throw new Error('Select at least two captured looks.');
  const chosen=looks.slice(0,mode==='grid'?4:2),images=await Promise.all(chosen.map((look)=>imageFromUrl(look.url)));
  const cellW=640,cellH=480,rows=mode==='grid'?2:1,canvas=document.createElement('canvas');canvas.width=cellW*2;canvas.height=cellH*rows;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#101412';ctx.fillRect(0,0,canvas.width,canvas.height);
  images.forEach((image,i)=>containImage(ctx,image,image.naturalWidth,image.naturalHeight,(i%2)*cellW,Math.floor(i/2)*cellH,cellW,cellH));return canvas;
}
