'use client';
import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Camera, CameraOff, ChevronRight, CircleHelp, Expand, Focus, Glasses, Layers, LockKeyhole, MicOff, ScanFace, Settings2, ShieldCheck, Shirt, Sparkles, Video, X } from 'lucide-react';
import { useCamera } from '@/hooks/use-camera';
import { useTracking } from '@/hooks/use-tracking';
import { useMirror } from '@/stores/mirror';
import { MirrorStage } from '@/components/camera/mirror-stage';
import { TrackingCard } from '@/components/feedback/tracking-card';
import { useShallow } from 'zustand/react/shallow';
import { api, type Preferences } from '@/services/api';

const upcoming = [
  { icon: Shirt, title: 'Virtual wardrobe', description: 'Find your next look', phase: 4 },
  { icon: ScanFace, title: 'Grooming studio', description: 'Explore a different side', phase: 5 },
  { icon: Glasses, title: 'Accessories', description: 'The finishing touches', phase: 5 },
];

export function Mirror() {
  const camera = useCamera();
  useTracking(camera.videoRef, camera.active);
  const state = useMirror(useShallow((s) => ({ showFace: s.showFace, showPose: s.showPose, trackingFps: s.trackingFps, error: s.error, update: s.update })));
  const [settings, setSettings] = useState(false);
  const [help, setHelp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    api<Preferences>('/settings').then((p) => { if (active) state.update({ showFace: p.show_face, showPose: p.show_pose, trackingFps: p.tracking_fps }); }).catch(() => {});
    return () => { active = false; };
  // Store action is stable; load preferences once.
  }, [state.update]);
  const savePreferences = async () => {
    try {
      await api('/settings', { method: 'PUT', body: JSON.stringify({ show_face: state.showFace, show_pose: state.showPose, tracking_fps: state.trackingFps }) });
      setNotice('Mirror preferences saved on this device.');
    } catch { setNotice('Could not save preferences. Check the backend and database migration.'); }
  };
  const fullscreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { setNotice('Fullscreen is unavailable in this browser. You can also use F11.'); }
  };
  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" aria-label="Aura home"><span className="brand-symbol">a</span><span>AURA<span className="brand-sub">THE INTELLIGENT MIRROR</span></span></a>
      <div className="top-center"><span className="live-dot" /> YOUR SPACE. YOUR REFLECTION.</div>
      <div className="header-actions"><span className="local-label"><LockKeyhole size={13} /> LOCAL & PRIVATE</span><button className={`icon-button ${settings ? 'selected' : ''}`} onClick={() => setSettings(!settings)} aria-label="Toggle settings" aria-expanded={settings}><Settings2 size={19} /></button></div>
    </header>

    <section className="workspace">
      <div className="mirror-column">
        <div className="section-heading"><div><div className="eyebrow">A LITTLE MOMENT FOR YOU</div><h1>Your best self, <em>in view.</em></h1></div><span className="edition">MIRROR / 01</span></div>
        <MirrorStage camera={camera} fullscreen={fullscreen} />
        {(camera.error || state.error) && <div className="error-banner" role="alert"><Activity size={17} /><span>{camera.error || state.error}</span></div>}
        <div className="mirror-footer"><span><span className={`live-dot ${camera.active ? '' : 'muted-dot'}`} />Camera {camera.active ? 'on' : 'off'}</span><span><MicOff size={14} />Microphone off</span><span className="footer-end"><ShieldCheck size={14} />Nothing recorded. Always.</span></div>
      </div>

      <aside className="context-panel">
        <div className="panel-title"><span className="eyebrow">YOUR MIRROR, REIMAGINED</span><Sparkles size={17} /></div>
        <h2>A space to <em>be you.</em></h2><p className="panel-intro">Explore your look. Find your presence.<br />Start with what’s right in front of you.</p>
        <TrackingCard active={camera.active} />
        <div className="upcoming-heading"><span className="eyebrow">A GLIMPSE OF WHAT’S NEXT</span><span>PHASES 4–7</span></div>
        <div className="feature-list">{upcoming.map(({ icon: Icon, title, description, phase }) => <button key={title} className="feature-row" onClick={() => setNotice(`${title} is planned for Phase ${phase}. This build implements the live mirror and real tracking in Phases 1–3.`)}><span className="feature-icon"><Icon size={21} strokeWidth={1.3} /></span><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={15} /></button>)}</div>
        <div className="privacy-card"><ShieldCheck size={22} strokeWidth={1.3} /><div><h3>Just you and your reflection.</h3><p>Frames stay between your browser and the configured local backend. No images are saved and no cloud AI is used.</p></div></div>
        <button className="help-link" onClick={() => setHelp(true)}><CircleHelp size={15} />A little guidance<ArrowUpRight size={14} /></button>
      </aside>
    </section>

    <nav className="bottom-nav" aria-label="Mirror tools"><div className="nav-tabs"><button className="nav-item current" aria-current="page"><Video size={20} /><span>Mirror</span></button>{[{ icon: Shirt, name: 'Try on' }, { icon: ScanFace, name: 'Grooming' }, { icon: Layers, name: 'Compare' }, { icon: Sparkles, name: 'Assistant' }, { icon: Focus, name: 'Eye contact' }].map(({ icon: Icon, name }) => <button className="nav-item future" key={name} onClick={() => setNotice(`${name} is planned for a later phase. Real camera and landmark tracking are available now.`)}><Icon size={20} /><span>{name}</span><span className="planned">SOON</span></button>)}</div><div className="nav-separator" /><button className={`camera-control ${camera.active ? 'camera-stop' : ''}`} disabled={camera.pending} onClick={camera.active ? camera.stop : camera.start}>{camera.active ? <CameraOff size={18} /> : <Camera size={18} />}<span>{camera.active ? 'Stop camera' : camera.pending ? 'Opening…' : 'Start camera'}</span></button></nav>
    <footer className="app-footer"><span>AURA SMART MIRROR</span><span>Designed around you.</span><span>LOCAL ENGINE · v0.1</span></footer>

    {settings && <section className="settings-popover" aria-label="Mirror settings"><div className="card-heading"><h3>Mirror settings</h3><button className="icon-button" aria-label="Close settings" onClick={() => setSettings(false)}><X size={18} /></button></div><label className="fps-label">Tracking target <select value={state.trackingFps} onChange={(e) => state.update({ trackingFps: Number(e.target.value) })}>{[5, 10, 15, 20, 30].map((fps) => <option key={fps} value={fps}>{fps} FPS</option>)}</select></label><p className="fine-print">Actual tracking speed depends on your CPU. Preview remains independent of inference.</p><button className="primary-button" onClick={savePreferences}>Save preferences</button><button className="secondary-button" onClick={fullscreen}><Expand size={15} />Fullscreen / kiosk view</button></section>}
    {(notice || help) && <div className="modal-backdrop" onClick={() => { setNotice(null); setHelp(false); }}><section className="dialog" role="dialog" aria-modal="true" aria-label={help ? 'Mirror guidance' : 'Mirror notice'} onClick={(e) => e.stopPropagation()}><div className="card-heading"><Sparkles size={20} /><button autoFocus className="icon-button" aria-label="Close dialog" onClick={() => { setNotice(null); setHelp(false); }}><X size={20} /></button></div><h2>{help ? 'Settle into your space.' : 'Your mirror is taking shape.'}</h2><p>{help ? 'Allow camera access, stand in good light, and face your webcam. Step back until your shoulders and torso are visible. Landmarks are estimates and may lag during fast movement. Head orientation is not eye gaze or actual eye contact. This mirror does not infer personality, emotions, confidence, or attractiveness.' : notice}</p></section></div>}
  </main>;
}
