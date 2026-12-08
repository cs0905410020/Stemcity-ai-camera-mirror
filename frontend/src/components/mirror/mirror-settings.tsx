'use client';
import { useShallow } from 'zustand/react/shallow';
import { Expand, X } from 'lucide-react';
import { useMirror } from '@/stores/mirror';
import { Toggle } from '@/components/common/toggle';
import type { useCamera } from '@/hooks/use-camera';
import { api } from '@/services/api';
export function MirrorSettings({ camera, close, fullscreen, notice,onValidate }: { camera: ReturnType<typeof useCamera>; close: () => void; fullscreen: () => Promise<void>; notice: (message: string) => void;onValidate:()=>void }) {
  const state = useMirror(useShallow((s) => ({ diagnostics: s.diagnostics, occlusion: s.occlusion,objectFit:s.objectFit, showFace: s.showFace, showPose: s.showPose, trackingFps: s.trackingFps, update: s.update })));
  const save = async () => {
    try { await api('/settings', { method: 'PUT', body: JSON.stringify({ show_face: state.showFace, show_pose: state.showPose, tracking_fps: state.trackingFps }) }); notice('Mirror preferences saved on this device.'); }
    catch { notice('Could not save preferences. Check FastAPI and run database migrations.'); }
  };
  return <section className="settings-popover" aria-label="Mirror settings"><div className="card-heading"><h3>Mirror settings</h3><button className="icon-button" aria-label="Close settings" onClick={close}><X size={18} /></button></div>
    <label className="camera-select">Camera<select value={camera.selectedDevice} disabled={camera.pending} onChange={(e) => void camera.switchCamera(e.target.value)}><option value="">Default camera</option>{camera.devices.map((device, i) => <option key={device.deviceId || i} value={device.deviceId}>{device.label || `Camera ${i + 1}`}</option>)}</select></label>
    <button className="secondary-button" onClick={() => void camera.refreshDevices()}>Refresh camera list</button>
    <p className="fine-print">Microphone off. Audio capture is disabled until the voice phase; microphone site permission is never requested here.</p>
    <label className="fps-label">Tracking target<select value={state.trackingFps} onChange={(e) => state.update({ trackingFps: Number(e.target.value) })}>{[5,10,15,20,30].map((fps) => <option key={fps} value={fps}>{fps} FPS</option>)}</select></label>
    <label className="fps-label">Camera fit<select value={state.objectFit} onChange={(e)=>state.update({objectFit:e.target.value as 'contain'|'cover'})}><option value="contain">Contain (no crop)</option><option value="cover">Cover (crop edges)</option></select></label>
    <button className="secondary-button" onClick={onValidate}>Physical webcam validation</button>
    <Toggle label="Developer diagnostics" checked={state.diagnostics} onChange={() => state.update({ diagnostics: !state.diagnostics })} />
    <Toggle label="Experimental forearm occlusion" checked={state.occlusion} onChange={() => state.update({ occlusion: !state.occlusion })} />
    <p className="fine-print">Occlusion combines visible forearm landmarks with a person mask. It can misalign during fast movement; it is not full arm segmentation.</p>
    <button className="primary-button" onClick={save}>Save preferences</button><button className="secondary-button" onClick={fullscreen}><Expand size={15} />Fullscreen / kiosk view</button>
  </section>;
}
