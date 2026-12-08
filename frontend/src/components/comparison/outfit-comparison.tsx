'use client';

import {useRef,useState,useCallback,type RefObject} from 'react';

import {useOutfitComparison} from '@/hooks/use-outfit-comparison';

import {useLiveComparison} from '@/hooks/use-live-comparison';

import type {LiveComparisonRenderer,LiveSide} from '@/services/rendering/live-comparison-renderer';

import type {SavedLook} from '@/types/outfits';

import {applyLook} from '@/services/look-configuration';

export function BeforeAfterSlider({look,divider,onChange}:{look:SavedLook;divider:number;onChange:(n:number)=>void}){

  if(!look.originalUrl)return <p>This capture has no original frame. Capture a new look to use same-frame comparison.</p>;

  return <div className="before-after"><img src={look.originalUrl} alt="Original from the same captured frame"/><img className="after-image" src={look.url} alt={look.generation?"AI visualization from the captured source":"Customized from the same captured frame"} style={{clipPath:`inset(0 0 0 ${divider*100}%)`}}/><label>Original / customized · same frame<input aria-label="Before and after divider" type="range" min="0" max="1" step=".01" value={divider} onChange={(e)=>onChange(Number(e.target.value))}/></label></div>;

}

export function OutfitComparison({videoRef,liveRef,divider,setDivider,left,right}:{videoRef:RefObject<HTMLVideoElement|null>;liveRef:RefObject<LiveComparisonRenderer|null>;divider:number;setDivider:(value:number)=>void;left:string;right:string}){

  const {chosen,looks,mode}=useOutfitComparison();const [fullscreen,setFullscreen]=useState<SavedLook|null>(null),[error,setError]=useState<string|null>(null);

  const canvas=useRef<HTMLCanvasElement>(null);const onError=useCallback((message:string)=>setError(message),[]);

  const side=(id:string):LiveSide=>id==='current'?'current':id==='original'?'original':looks.find((look)=>look.id===id)??'original';

  return <div className="comparison-stage" aria-label="Outfit comparison">

    {mode==='live'?<LiveView videoRef={videoRef} canvas={canvas} liveRef={liveRef} a={side(left)} b={side(right)} divider={divider} onError={onError}/>:mode==='slider'&&chosen[0]?<BeforeAfterSlider look={chosen[0]} divider={divider} onChange={setDivider}/>:<div className={`comparison-grid ${mode==='grid'?'four-up':''}`}>{chosen.slice(0,mode==='grid'?4:2).map((look)=><article key={look.id}><button className="look-image" onClick={()=>setFullscreen(look)} title="Enlarge captured look"><img src={look.url} alt={look.name}/></button><strong>{look.generation?"AI visualization · ":""}{look.name}</strong><small>{new Date(look.created_at).toLocaleTimeString()} · {look.selection.clothing?.name??'Original clothing'} {look.look.clothing?.color} {look.look.clothing?.pattern} · {look.selection.overlays.map((x)=>x.item.name).join(', ')||'No face accessories'}</small><button disabled={look.generation?.restorable===false} onClick={()=>void applyLook(look.look).catch((e:Error)=>setError(e.message))}>Apply Look</button></article>)}</div>}

    {!chosen.length&&mode!=='live'&&<p className="comparison-empty">Capture and select looks from the gallery. Camera access is required to create real snapshots.</p>}

    {error&&<p role="alert">{error}</p>}

    {fullscreen&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Full outfit preview"><button className="image-fullscreen" onClick={()=>setFullscreen(null)}><img src={fullscreen.url} alt={fullscreen.name}/><span>Close preview</span></button></div>}

  </div>;

}

function LiveView({videoRef,canvas,liveRef,a,b,divider,onError}:{videoRef:RefObject<HTMLVideoElement|null>;canvas:RefObject<HTMLCanvasElement|null>;liveRef:RefObject<LiveComparisonRenderer|null>;a:LiveSide;b:LiveSide;divider:number;onError:(m:string)=>void}){

  useLiveComparison(videoRef,canvas,liveRef,a,b,divider,onError);return <><canvas className="live-comparison-canvas" ref={canvas} aria-label="Single-camera live split comparison"/><span className="live-comparison-label">A / B · one camera, one tracking stream</span></>;

}
