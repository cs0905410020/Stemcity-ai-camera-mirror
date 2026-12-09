'use client';
import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowUpRight, ChevronLeft, ChevronRight, CircleHelp, Eye, LockKeyhole, PanelRightClose, PanelRightOpen, Settings2, Shirt, Sparkles, X } from 'lucide-react';
import { useCamera } from '@/hooks/use-camera';
import { useTracking } from '@/hooks/use-tracking';
import { useMirror } from '@/stores/mirror';
import { useTryOnStore } from '@/stores/tryon';
import { MirrorStage } from '@/components/camera/mirror-stage';
import { TrackingCard } from '@/components/feedback/tracking-card';
import { ClothingCatalogue } from '@/components/clothing/clothing-catalogue';
import { CapturePreview } from '@/components/clothing/capture-preview';
import { MirrorToolbar } from './mirror-toolbar';
import { MirrorSettings } from './mirror-settings';
import { useVirtualTryOn } from '@/hooks/use-virtual-try-on';
import { useMirrorCapture } from '@/hooks/use-mirror-capture';
import type { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
import {AssetCatalogue} from '@/components/grooming/asset-catalogue';
import {SelectedItemsToolbar} from './selected-items-toolbar';
import {MirrorDiagnostics} from '@/components/feedback/mirror-diagnostics';
import {WebcamValidationPanel} from '@/components/feedback/webcam-validation-panel';
import {useCameraDiagnostics} from '@/hooks/use-camera-diagnostics';
import type {MirrorMode} from '@/types/assets';
import { api, type Preferences } from '@/services/api';
import {ComparisonToolbar} from '@/components/comparison/comparison-toolbar';
import {OutfitComparison} from '@/components/comparison/outfit-comparison';
import {useOutfitCapture} from '@/hooks/use-outfit-capture';
import {useVoiceAssistant} from '@/hooks/use-voice-assistant';
import {VoiceAssistant} from '@/components/assistant/voice-assistant';
import {useOutfitStore} from '@/stores/outfits';
import {useAssistantStore} from '@/stores/assistant';
import type {LiveComparisonRenderer} from '@/services/rendering/live-comparison-renderer';
import {usePresentationSession} from '@/hooks/use-presentation-session';
import {useAudioAnalysis} from '@/hooks/use-presentation-audio';
import {useMockInterview} from '@/hooks/use-mock-interview';
import {useSessionRecording} from '@/hooks/use-session-recording';
import {usePresentationStore} from '@/stores/presentation';
import {PresentationCoach} from '@/components/presentation/presentation-coach';
import {PresentationStage} from '@/components/presentation/live-coaching';
import {executePracticeCommand} from '@/services/presentation/commands';
import {useAITryOn} from '@/hooks/use-ai-try-on';
import {AIRealisticPreview} from '@/components/clothing/ai-realistic-preview';
import {executeAICommand} from '@/services/ai-commands';
export function Mirror() {
  const camera = useCamera();
  useTracking(camera.videoRef, camera.active, camera.session);
  const previousCameraSession=useRef(camera.session);
  useEffect(()=>{if(camera.session!==previousCameraSession.current){const s=usePresentationStore.getState();s.update({calibration:null});if(s.engine)s.engine.calibration=null;previousCameraSession.current=camera.session;}},[camera.session]);
  const catalogue = useVirtualTryOn();
  const engineRef = useRef<VirtualOverlayRenderer | null>(null);
  const ai=useAITryOn(camera.videoRef,engineRef);
  const capture = useMirrorCapture(camera.videoRef, engineRef);
  const captureLook=useOutfitCapture(capture);
  const practiceAudio=useAudioAnalysis();
  const practice=usePresentationSession(practiceAudio.flush);
  const interview=useMockInterview();
  const recording=useSessionRecording(camera.videoRef,engineRef,practiceAudio.start,practiceAudio.stop);
  const liveRef=useRef<LiveComparisonRenderer|null>(null);
  const [divider,setDivider]=useState(.5),[left,setLeft]=useState('original'),[right,setRight]=useState('current');
  const setSides=(a:string,b:string)=>{setLeft(a);setRight(b);};
  const assistantControl=useRef<(operation:string)=>Promise<void>>(async()=>{});
  const error = useMirror((s) => s.error), diagnostics = useMirror((s) => s.diagnostics);
  const selectedName = useTryOnStore((s) => s.selected?.name);
  const remoteImageOptIn=useTryOnStore((s)=>!s.aiSettings.local_only&&s.aiSettings.remote_consent);
  const [settings, setSettings] = useState(false), [panelOpen, setPanelOpen] = useState(true), [hidden, setHidden] = useState(false);
  const [mode, setMode] = useState<MirrorMode>('tryon');
  const [validation,setValidation]=useState(false);
  const measurements=useCameraDiagnostics(camera.videoRef,camera.active,diagnostics||validation);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    api<Preferences>('/settings').then((p) => { if (active) useMirror.getState().update({ showFace: p.show_face, showPose: p.show_pose, trackingFps: p.tracking_fps }); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setHidden(false); setNotice(null); setSettings(false); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  const fullscreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { setNotice('Fullscreen is unavailable in this browser. You can also use F11.'); }
  };
  const onMode = (next: MirrorMode) => { setMode(next); setPanelOpen(next !== 'mirror'); };
  const assistant=useVoiceAssistant({ai:(action)=>executeAICommand(action,ai,()=>onMode('tryon')),practice:(action)=>executePracticeCommand(action,practice,interview,()=>onMode('coach')),navigate:onMode,camera:async(enabled)=>{if(enabled)await camera.start();else camera.stop();return camera.isRunning()===enabled;},fullscreen:async(enabled)=>{try{if(enabled&&!document.fullscreenElement)await document.documentElement.requestFullscreen();else if(!enabled&&document.fullscreenElement)await document.exitFullscreen();return !!document.fullscreenElement===enabled;}catch{return false;}},controls:(visible)=>setHidden(!visible),capture:captureLook,assistant:(operation)=>assistantControl.current(operation),swapComparison:()=>setSides(right,left)},mode);
  assistantControl.current=assistant.control;
  useEffect(()=>{const sync=()=>{const p=usePresentationStore.getState();useMirror.getState().update({coaching:mode==='coach'||p.status==='running'||p.calibrating,hands:p.settings.hands&&(mode==='coach'||p.status==='running')});};sync();const unsubscribe=usePresentationStore.subscribe((p,old)=>{if(p.status!==old.status||p.calibrating!==old.calibrating||p.settings.hands!==old.settings.hands)sync();});return()=>{unsubscribe();useMirror.getState().update({coaching:false,hands:false});};},[mode]);
  return <main className={`app-shell phase-four ${hidden ? 'controls-hidden' : ''} ${!panelOpen ? 'panel-collapsed' : ''}`}>
    {!hidden && <header className="topbar"><a className="brand" href="/" aria-label="Aura home"><span className="brand-symbol">a</span><span>AURA<span className="brand-sub">THE INTELLIGENT MIRROR</span></span></a><div className="top-center"><span className="live-dot" /> YOUR PRIVATE FITTING ROOM</div><div className="header-actions"><span className="local-label"><LockKeyhole size={13} /> {remoteImageOptIn?'REMOTE AI OPT-IN':'LOCAL & PRIVATE'}</span><button className="icon-button" onClick={() => setPanelOpen(!panelOpen)} aria-label={panelOpen ? 'Collapse wardrobe panel' : 'Open wardrobe panel'} aria-expanded={panelOpen}>{panelOpen ? <PanelRightClose size={19} /> : <PanelRightOpen size={19} />}</button><button className="icon-button" onClick={() => setSettings(!settings)} aria-label="Toggle settings" aria-expanded={settings}><Settings2 size={19} /></button></div></header>}
    <section className="workspace"><div className="mirror-column">
      {!hidden && <div className="compact-heading"><span className="eyebrow">{selectedName || 'YOUR REFLECTION, REIMAGINED'}</span><span className="outfit-cycle"><button aria-label="Previous outfit" onClick={() => useTryOnStore.getState().cycle(-1)}><ChevronLeft size={16} /></button><button aria-label="Next outfit" onClick={() => useTryOnStore.getState().cycle(1)}><ChevronRight size={16} /></button></span></div>}
      <MirrorStage camera={camera} fullscreen={fullscreen} engineRef={engineRef} onCapture={() => void capture.capture()} onHide={() => { setHidden(true); setSettings(false); }} hidden={hidden} recording={recording.state==='recording'||recording.state==='paused'}><PresentationStage visible={mode==='coach'} announce={assistant.announce}/>{(recording.state==='recording'||recording.state==='paused')&&<span className="stage-recording-indicator" role="status">● {recording.state==='paused'?'RECORDING PAUSED':'RECORDING'} · LOCAL</span>}{mode==='compare'&&<OutfitComparison videoRef={camera.videoRef} liveRef={liveRef} divider={divider} setDivider={setDivider} left={left} right={right}/>}</MirrorStage>
      {(camera.error || error || capture.error) && <div className="error-banner" role="alert"><Activity size={17} /><span>{camera.error || error || capture.error}</span>{capture.error && <button aria-label="Dismiss capture error" onClick={capture.clearError}><X size={16} /></button>}</div>}
    </div>{panelOpen && !hidden && <aside className="context-panel">
      {mode==='coach'?<PresentationCoach session={practice} audio={practiceAudio} interview={interview} recording={recording} announce={assistant.announce}/>:mode==='compare'?<ComparisonToolbar capture={captureLook} liveRef={liveRef} divider={divider} setDivider={setDivider} left={left} right={right} setSides={setSides}/>:mode === 'tryon' ? <><AIRealisticPreview ai={ai}/><ClothingCatalogue {...catalogue} /></> : mode==='grooming'||mode==='eyewear'?<AssetCatalogue mode={mode} key={mode}/>:<button className="primary-button" onClick={() => onMode('tryon')}><Shirt size={18} />Open wardrobe<ArrowUpRight size={17} /></button>}
      {diagnostics && <><TrackingCard active={camera.active} /><MirrorDiagnostics sample={measurements} engineRef={engineRef}/></>}
      <button className="help-link" onClick={() => setNotice('Stand in good light with shoulders and hips visible. Garments use an approximate 2D torso transform, not realistic drape or sizing. Tracking may lag fast movement. Occlusion is experimental and can be disabled in settings. Head orientation is not actual eye contact. No personality, emotion or attractiveness is inferred.')}><CircleHelp size={15} />Mirror guidance<ArrowUpRight size={14} /></button>
    </aside>}</section>
    {!hidden&&<SelectedItemsToolbar/>}
    {!hidden && <MirrorToolbar camera={camera} mode={mode} onMode={onMode} notice={setNotice} assistant={()=>useAssistantStore.getState().update({open:true})} />}
    {hidden && <button className="restore-controls" onClick={() => setHidden(false)}><Eye size={18} />Show controls</button>}
    {settings && !hidden && <MirrorSettings camera={camera} close={() => setSettings(false)} fullscreen={fullscreen} notice={setNotice} onValidate={()=>{setSettings(false);setValidation(true);}} />}
    {validation&&<WebcamValidationPanel camera={camera} sample={measurements} close={()=>setValidation(false)} fullscreen={fullscreen}/>}
    {capture.preview && <CapturePreview onSave={()=>{if(capture.snapshot){useOutfitStore.getState().add(capture.snapshot);capture.remove();onMode('compare');}}} url={capture.preview} onRetake={() => { capture.remove(); void capture.capture(); }} onDelete={capture.remove} />}
    <VoiceAssistant assistant={assistant}/>
    {notice && <div className="modal-backdrop" onClick={() => setNotice(null)}><section className="dialog" role="dialog" aria-modal="true" aria-label="Mirror notice" onClick={(e) => e.stopPropagation()}><div className="card-heading"><Sparkles size={20} /><button autoFocus className="icon-button" aria-label="Close dialog" onClick={() => setNotice(null)}><X size={20} /></button></div><h2>Your mirror, your space.</h2><p>{notice}</p></section></div>}
  </main>;
}
