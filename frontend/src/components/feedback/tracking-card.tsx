'use client';
import { Check, Focus } from 'lucide-react';
import { useMirror } from '@/stores/mirror';
import { Toggle } from '@/components/common/toggle';

export function TrackingCard({ active }: { active: boolean }) {
  const state = useMirror();
  const face = !!state.result?.face.length, pose = !!state.result?.pose.length;
  const models = state.result?.models;
  return (
<section className="tracking-card"><div className="card-heading"><span className="small-icon"><Focus size={18} /></span><h3>Live tracking</h3><span className={`status-pill ${state.connection === 'connected' ? 'ready' : ''}`}>{state.connection === 'connected' ? 'CONNECTED' : state.connection.toUpperCase()}</span></div>
          <div className="tracking-line"><span>Face landmarks</span><span className={face ? 'detected' : ''}>{models?.face.state === 'unavailable' ? 'Unavailable' : face ? 'Detected' : active ? 'Searching' : 'Standby'}{face && <Check size={13} />}</span></div>
          <div className="tracking-line"><span>Body positioning</span><span className={pose ? 'detected' : ''}>{models?.pose.state === 'unavailable' ? 'Unavailable' : pose ? 'Detected' : active ? 'Searching' : 'Standby'}{pose && <Check size={13} />}</span></div>
          <div className="tracking-line"><span>Pose visibility</span><span>{state.result?.pose_confidence != null ? `${Math.round(state.result.pose_confidence * 100)}%` : '—'}</span></div>
          <div className="tracking-line"><span>Processing latency</span><span>{state.result ? `${state.result.processing_ms} ms` : '—'}</span></div>
          <div className="tracking-divider" /><Toggle label="Face landmark overlay" checked={state.showFace} onChange={() => state.update({ showFace: !state.showFace })} /><Toggle label="Body landmark overlay" checked={state.showPose} onChange={() => state.update({ showPose: !state.showPose })} />
          <p className="fine-print">Face confidence is not exposed by this model. Pose visibility describes landmark visibility, not certainty about a person.</p>
          {models && Object.entries(models).map(([name, model]) => model.detail && <p className="model-warning" key={name}>{model.detail}</p>)}
        </section>
  );
}
