'use client';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Camera, Expand, Focus, LockKeyhole, ScanFace, ShieldCheck } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useMirror } from '@/stores/mirror';
import type { useCamera } from '@/hooks/use-camera';
import { TrackingOverlay } from './tracking-overlay';

export function MirrorStage({ camera, fullscreen }: { camera: ReturnType<typeof useCamera>; fullscreen: () => Promise<void> }) {
  const { face, pose, fps } = useMirror(useShallow((s) => ({ face: !!s.result?.face.length, pose: !!s.result?.pose.length, fps: s.fps })));
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
<div className="mirror-stage">
          <video ref={camera.videoRef} className={`mirror-video ${camera.active ? 'active' : ''}`} autoPlay muted playsInline aria-label="Horizontally mirrored live webcam" />
          <TrackingOverlay videoRef={camera.videoRef} />
          <div className="stage-top"><span className="mode-tag"><span className={`live-dot ${camera.active ? '' : 'muted-dot'}`} /> {camera.active ? 'LIVE MIRROR' : 'MIRROR STANDBY'}</span><button className="stage-button" onClick={fullscreen} aria-label="Toggle fullscreen"><Expand size={17} /></button></div>
          <div className="clock"><span>{now?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) ?? '—:—'}</span><p>{now?.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'Your personal mirror'}</p></div>
          {!camera.active && <div className="camera-empty"><div className="focus-frame"><ScanFace size={58} strokeWidth={0.8} /></div><span className="eyebrow">MAKE ROOM FOR YOURSELF</span><h2>A clearer perspective.</h2><p>Your reflection is the starting point.<br />Turn on your camera to enter your mirror.</p><button className="primary-button" onClick={camera.start} disabled={camera.pending}><Camera size={17} />{camera.pending ? 'Opening camera…' : 'Start my mirror'}<ArrowUpRight size={17} /></button><span className="consent-note"><ShieldCheck size={13} /> Camera only · No microphone · No recording</span></div>}
          {camera.active && <div className="position-hint"><Focus size={16} />{face && pose ? 'You’re in frame. Move naturally.' : face ? 'Step back to bring your shoulders into view.' : 'Face the camera in a well-lit space.'}</div>}
          <div className="stage-bottom"><span><LockKeyhole size={13} /> PROCESSED ON YOUR DEVICE</span><span className="resolution">{camera.active ? 'LIVE CAMERA' : '720p CAPTURE'}<i />{fps} TRACKING FPS</span></div>
        </div>
  );
}
