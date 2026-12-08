'use client';
import { Download, RotateCcw, Trash2, X } from 'lucide-react';
export function CapturePreview({ url, onRetake, onDelete, onSave }: { url: string; onRetake: () => void; onDelete: () => void; onSave?:()=>void }) {
  return <div className="modal-backdrop"><section className="dialog capture-dialog" role="dialog" aria-modal="true" aria-label="Outfit capture preview"><div className="card-heading"><h3>Your outfit capture</h3><button autoFocus className="icon-button" onClick={onDelete} aria-label="Close capture"><X size={18} /></button></div>
    {/* Blob URLs are user-created local media, never uploaded. */}
    <img src={url} alt="Your captured live mirror with the selected outfit" />
    <p className="fine-print">Preview stays in memory. Save downloads to your device; Delete discards it.</p><div className="capture-actions">{onSave&&<button onClick={onSave}>Keep in look gallery</button>}<button onClick={onRetake}><RotateCcw size={16} />Retake</button><a className="primary-button" href={url} download={`aura-outfit-${Date.now()}.png`}><Download size={16} />Save locally</a><button onClick={onDelete}><Trash2 size={16} />Delete</button></div>
  </section></div>;
}
