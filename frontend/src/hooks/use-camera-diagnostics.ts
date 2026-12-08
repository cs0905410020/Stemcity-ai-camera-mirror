'use client';
import {useEffect,useState,type RefObject} from 'react';
import {api} from '@/services/api';
import {diagnosticMeasurements} from '@/services/diagnostics';
import {useMirror} from '@/stores/mirror';
export interface ProcessMetrics {backend_cpu_percent:number|null;backend_memory_mb:number;system_cpu_percent:number|null;system_memory_percent:number;system_memory_used_mb:number;cpu_scope:string;memory_scope:string;sampled_at:number}
export interface CameraDiagnostics {sampled_at:string;camera_fps:number|null;tracking_fps:number|null;inference_ms:number|null;round_trip_ms:number|null;render_ms:number|null;render_fps:number|null;browser_heap_mb:number|null;process:ProcessMetrics|null;resolution:string|null;connection:string;face_points:number;pose_points:number;camera_active:boolean}
export function useCameraDiagnostics(videoRef:RefObject<HTMLVideoElement|null>,active:boolean,enabled:boolean){
  const [sample,setSample]=useState<CameraDiagnostics|null>(null);
  useEffect(()=>{
    if(!enabled)return;
    let cancelled=false,process:ProcessMetrics|null=null,polling=false,callback=0,frameCount=0,frameStart=performance.now();
    const controller=new AbortController();
    const video=videoRef.current;let playbackFrames:number|null=null,playbackTime=performance.now();
    const hasCallback=!!video&&typeof video.requestVideoFrameCallback==='function';
    const count=(now:number)=>{if(cancelled)return;frameCount++;if(now-frameStart>=1000){diagnosticMeasurements.setCameraFps(frameCount*1000/(now-frameStart));frameCount=0;frameStart=now;}callback=video!.requestVideoFrameCallback(count);};
    if(active&&hasCallback)callback=video!.requestVideoFrameCallback(count);else diagnosticMeasurements.setCameraFps(null);
    const tick=()=>{
      if(active&&!hasCallback&&video?.getVideoPlaybackQuality){const frames=video.getVideoPlaybackQuality().totalVideoFrames,now=performance.now();if(playbackFrames!==null&&now>playbackTime)diagnosticMeasurements.setCameraFps((frames-playbackFrames)*1000/(now-playbackTime));playbackFrames=frames;playbackTime=now;}
      const s=useMirror.getState(),m=diagnosticMeasurements.snapshot();
      const memory=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory;
      setSample({sampled_at:new Date().toISOString(),camera_fps:active?m.cameraFps:null,tracking_fps:s.result?s.fps:null,inference_ms:s.result?.processing_ms??null,round_trip_ms:s.result?s.roundTripMs:null,render_ms:active?m.renderMs:null,render_fps:active?m.renderFps:null,browser_heap_mb:memory?memory.usedJSHeapSize/1024**2:null,process,resolution:active&&video?.videoWidth?`${video.videoWidth} × ${video.videoHeight}`:null,connection:s.connection,face_points:s.result?.face.length??0,pose_points:s.result?.pose.length??0,camera_active:active});
      if(!polling){polling=true;api<ProcessMetrics>('/system/metrics',{signal:controller.signal}).then((data)=>{process=data;}).catch(()=>{process=null;}).finally(()=>{polling=false;});}
    };
    tick();const timer=setInterval(tick,1000);
    return()=>{cancelled=true;controller.abort();clearInterval(timer);if(hasCallback&&callback)video!.cancelVideoFrameCallback(callback);diagnosticMeasurements.setCameraFps(null);};
  },[videoRef,active,enabled]);
  return sample;
}
