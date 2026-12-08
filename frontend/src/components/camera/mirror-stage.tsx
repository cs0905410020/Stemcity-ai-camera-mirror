'use client';
import { useEffect, useState, type RefObject } from 'react';
import { ArrowUpRight, Camera, Expand, EyeOff, LockKeyhole, ScanFace } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useMirror } from '@/stores/mirror';
import type { useCamera } from '@/hooks/use-camera';
import { TrackingOverlay } from './tracking-overlay';
import { VirtualOverlay } from '@/components/clothing/virtual-overlay';
import { BodyPositionGuide } from '@/components/feedback/body-position-guide';
import type { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
export function MirrorStage({ camera, fullscreen, engineRef, onCapture, onHide, hidden, children, recording=false }: {
  camera: ReturnType<typeof useCamera>; fullscreen: () => Promise<void>; engineRef: RefObject<VirtualOverlayRenderer | null>;
  onCapture: () => void; onHide: () => void; hidden: boolean; children?: React.ReactNode; recording?:boolean;
}) {
  const objectFit=useMirror((s)=>s.objectFit);
  const diagnostics = useMirror((s) => s.diagnostics);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  return <div className="mirror-stage">
    <video style={{objectFit}} ref={camera.videoRef} className={`mirror-video ${camera.active ? 'active' : ''}`} autoPlay muted playsInline aria-label="Horizontally mirrored live webcam" />
    <VirtualOverlay videoRef={camera.videoRef} engineRef={engineRef} />
    {diagnostics && <TrackingOverlay videoRef={camera.videoRef} />}
    <div className="stage-top"><span className="mode-tag"><span className={`live-dot ${camera.active ? '' : 'muted-dot'}`} />{camera.active ? 'LIVE MIRROR · LOCAL' : 'MIRROR STANDBY'}</span>{!hidden && <div className="stage-tools"><button className="stage-button" onClick={onHide} aria-label="Hide controls"><EyeOff size={18} /></button><button className="stage-button" onClick={fullscreen} aria-label="Toggle fullscreen"><Expand size={18} /></button></div>}</div>
    {!camera.active && <div className="clock"><span>{now?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) ?? '—:—'}</span><p>{now?.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) ?? ''}</p></div>}
    {!camera.active && <div className="camera-empty"><div className="focus-frame"><ScanFace size={58} strokeWidth={.8} /></div><span className="eyebrow">YOUR PRIVATE FITTING ROOM</span><h2>A clearer perspective.</h2><p>Start your camera. Choose a look.<br />Keep your shoulders and hips in view.</p><button className="primary-button" onClick={camera.start} disabled={camera.pending}><Camera size={17} />{camera.pending ? 'Opening camera…' : 'Start my mirror'}<ArrowUpRight size={17} /></button><span className="consent-note">Explicit camera permission · Microphone has separate controls</span></div>}
    <BodyPositionGuide active={camera.active} />
    <div className="stage-bottom"><span><LockKeyhole size={13} /> {recording?'LOCAL RECORDING · NO UPLOAD':'LOCAL VIDEO · NO RECORDING'}</span>{camera.active && !hidden && <button className="capture-button" onClick={onCapture}><Camera size={17} />Capture image</button>}</div>
    {diagnostics && <StageDiagnostics />}
    {children}
  </div>;
}
function StageDiagnostics() {
  const state = useMirror(useShallow((s) => ({ fps: s.fps, result: s.result, roundTripMs: s.roundTripMs, connection: s.connection })));
  return <output className="stage-diagnostics">{state.fps} FPS · {state.result?.processing_ms ?? '—'} ms inference · {state.roundTripMs} ms round trip · {state.connection}<br />People: {state.result?.person_count ?? 0} · Primary: {state.result?.primary_id ?? '—'} · Pose visibility: {state.result?.pose_confidence == null ? '—' : `${Math.round(state.result.pose_confidence * 100)}%`}</output>;
}
