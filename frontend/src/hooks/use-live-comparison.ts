'use client';
import {useEffect,type RefObject} from 'react';
import {LiveComparisonRenderer,type LiveSide} from '@/services/rendering/live-comparison-renderer';
import {useMirror} from '@/stores/mirror';
export function useLiveComparison(video:RefObject<HTMLVideoElement|null>,canvas:RefObject<HTMLCanvasElement|null>,engine:RefObject<LiveComparisonRenderer|null>,a:LiveSide,b:LiveSide,divider:number,onError:(message:string)=>void){
  useEffect(()=>{
    const renderer=new LiveComparisonRenderer(a,b);engine.current=renderer;useMirror.getState().update({liveComparison:true});let frame=0;
    const draw=(now:number)=>{const output=canvas.current,source=video.current;if(output&&source){try{renderer.render(source,now);if(output.width!==renderer.canvas.width||output.height!==renderer.canvas.height){output.width=renderer.canvas.width;output.height=renderer.canvas.height;}output.getContext('2d')?.drawImage(renderer.canvas,0,0);}catch{/* Camera state is displayed by the existing mirror UI. */}}frame=requestAnimationFrame(draw);};frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);renderer.dispose();engine.current=null;useMirror.getState().update({liveComparison:false});};
  },[video,canvas,engine,a,b,onError]);
  useEffect(()=>{if(engine.current)engine.current.divider=divider;},[divider,engine]);
}
