'use client';
import {useEffect,useState,type RefObject} from 'react';
import type {CameraDiagnostics} from '@/hooks/use-camera-diagnostics';
import type {VirtualOverlayRenderer} from '@/services/rendering/virtual-overlay-renderer';
const value=(n:number|null|undefined,suffix='')=>n==null?'Unavailable':`${n.toFixed(1)}${suffix}`;
export function MirrorDiagnostics({sample,engineRef}:{sample:CameraDiagnostics|null;engineRef?:RefObject<VirtualOverlayRenderer|null>}){
  const [assets,setAssets]=useState<ReturnType<VirtualOverlayRenderer['faces']['status']>>([]);
  useEffect(()=>{if(!engineRef)return;const timer=setInterval(()=>setAssets(engineRef.current?.faces.status()??[]),1000);return()=>clearInterval(timer);},[engineRef]);
  return <section className="diagnostics-panel" aria-label="Developer diagnostics"><h3>Measured diagnostics</h3><dl>
    {Object.entries({'Camera FPS':value(sample?.camera_fps),'Tracking FPS':value(sample?.tracking_fps),'Inference':value(sample?.inference_ms,' ms'),'Round trip':value(sample?.round_trip_ms,' ms'),'Overlay draw CPU time':value(sample?.render_ms,' ms'),'Overlay draw FPS':value(sample?.render_fps),'System CPU':value(sample?.process?.system_cpu_percent,'%'),'System RAM used':value(sample?.process?.system_memory_used_mb,' MB'),'Backend CPU (one core = 100%)':value(sample?.process?.backend_cpu_percent,'%'),'Backend RSS':value(sample?.process?.backend_memory_mb,' MB'),'Browser heap (if exposed)':value(sample?.browser_heap_mb,' MB'),'Camera resolution':sample?.resolution??'Unavailable','Connection':sample?.connection??'Not sampled','Face / pose points':sample?`${sample.face_points} / ${sample.pose_points}`:'Unavailable'}).map(([key,text])=><div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}
  </dl>{assets.map((asset)=><p className="fine-print" key={asset.slot}>{asset.name}: {asset.error??(asset.loading?'Loading':!asset.visible?'Hidden':asset.aligned?'Aligned':'Required anchors unavailable')}</p>)}<p className="fine-print">Draw time measures CPU submission, not sensor-to-screen latency. Backend CPU/RSS excludes the browser. Unavailable values are not zero measurements.</p></section>;
}
