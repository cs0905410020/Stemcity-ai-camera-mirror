'use client';
import { Camera, CameraOff, Focus, Layers, ScanFace, Glasses, Shirt, Sparkles, Video } from 'lucide-react';
import type {MirrorMode} from '@/types/assets';
import type { useCamera } from '@/hooks/use-camera';
export function MirrorToolbar({ camera, mode, onMode, assistant }: { camera: ReturnType<typeof useCamera>; mode: MirrorMode; onMode: (mode: MirrorMode) => void; notice: (text: string) => void; assistant:()=>void }) {
  return <nav className="bottom-nav" aria-label="Mirror tools"><div className="nav-tabs">
    <button className={`nav-item ${mode === 'mirror' ? 'current' : ''}`} aria-current={mode === 'mirror' ? 'page' : undefined} onClick={() => onMode('mirror')}><Video size={20} /><span>Mirror</span></button>
    <button className={`nav-item ${mode === 'tryon' ? 'current' : ''}`} aria-current={mode === 'tryon' ? 'page' : undefined} onClick={() => onMode('tryon')}><Shirt size={20} /><span>Try On</span></button>
    {[{icon:ScanFace,name:'Grooming',key:'grooming'},{icon:Glasses,name:'Eyewear',key:'eyewear'}].map(({icon:Icon,name,key})=><button key={key} className={`nav-item ${mode===key?'current':''}`} aria-current={mode===key?'page':undefined} onClick={()=>onMode(key as MirrorMode)}><Icon size={20}/><span>{name}</span></button>)}
    <button className={`nav-item ${mode==='compare'?'current':''}`} onClick={()=>onMode('compare')}><Layers size={20}/><span>Compare</span></button>
    <button className="nav-item" onClick={assistant}><Sparkles size={20}/><span>AI Assistant</span></button>
    <button className={`nav-item ${mode==='coach'?'current':''}`} onClick={()=>onMode('coach')}><Focus size={20}/><span>Presentation Coach</span></button>
  </div><div className="nav-separator" /><button className={`camera-control ${camera.active ? 'camera-stop' : ''}`} disabled={camera.pending} onClick={camera.active ? camera.stop : camera.start}>{camera.active ? <CameraOff size={18} /> : <Camera size={18} />}<span>{camera.active ? 'Stop camera' : camera.pending ? 'Opening…' : 'Start camera'}</span></button></nav>;
}
