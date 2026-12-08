'use client';
import {useState} from 'react';
import {X,Download} from 'lucide-react';
import type {useCamera} from '@/hooks/use-camera';
import type {CameraDiagnostics} from '@/hooks/use-camera-diagnostics';
import {MirrorDiagnostics} from './mirror-diagnostics';
import {createValidationReport,recordValidation,validationSummary,parseValidationReport,VALIDATION_CHECKS,type CheckStatus} from '@/services/webcam-validation';
export function WebcamValidationPanel({camera,sample,close,fullscreen}:{camera:ReturnType<typeof useCamera>;sample:CameraDiagnostics|null;close:()=>void;fullscreen:()=>Promise<void>}){
  const [report,setReport]=useState(createValidationReport),[message,setMessage]=useState('');
  const summary=validationSummary(report);
  const exportReport=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({...report,summary},null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='stemcity-webcam-validation.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  return <aside className="webcam-validation-panel" role="dialog" aria-modal="false" aria-label="Physical webcam validation"><div className="card-heading"><h3>Physical webcam validation</h3><button autoFocus className="icon-button" onClick={close} aria-label="Close webcam validation"><X size={18}/></button></div>
    <p className="fine-print">Manual user-reported checks. No item is automatically marked passed. Reports contain notes and metrics, never images or landmarks. Keep notes free of sensitive personal data.</p>
    <p className="validation-camera-status" role="status">{camera.active?'Camera active':camera.error??'Camera is off'} · {camera.devices.length} browser-visible camera(s)</p>
    <div className="outfit-actions"><button onClick={camera.active?camera.stop:camera.start} disabled={camera.pending}>{camera.active?'Stop camera':'Start camera'}</button><button onClick={()=>void camera.refreshDevices()}>Refresh cameras</button><button onClick={fullscreen}>Fullscreen</button></div>
    <label className="camera-select">Camera<select aria-label="Validation camera" value={camera.selectedDevice} onChange={(e)=>void camera.switchCamera(e.target.value)} disabled={camera.pending}><option value="">Default camera</option>{camera.devices.map((d,i)=><option key={d.deviceId||i} value={d.deviceId}>{d.label||`Camera ${i+1}`}</option>)}</select></label>
    <MirrorDiagnostics sample={sample}/><button className="secondary-button" onClick={()=>{if(sample){setReport((r)=>({...r,samples:[...r.samples.slice(-119),sample]}));setMessage('Recorded the displayed measurement; unavailable values remain null.');}}} disabled={!sample}>Record current measurements</button>
    <p className="fine-print">Verify each behavior on your own webcam, then choose Pass, Fail or Blocked. Camera switching requires multiple devices. Fullscreen can require F11. Movement, lighting and capture appearance cannot be verified without a real feed.</p>
    <div className="validation-checks">{VALIDATION_CHECKS.map(([id,label])=><div key={id}><label>{label}<select aria-label={`${label} result`} value={report.checks[id].status} onChange={(e)=>setReport((r)=>recordValidation(r,id,e.target.value as CheckStatus,r.checks[id].notes))}><option value="not-run">Not run</option><option value="pass">Pass (self-reported)</option><option value="fail">Fail</option><option value="blocked">Blocked</option></select></label><input aria-label={`${label} notes`} placeholder="Observed result / limitation" maxLength={500} value={report.checks[id].notes} onChange={(e)=>setReport((r)=>({...r,checks:{...r.checks,[id]:{...r.checks[id],notes:e.target.value}}}))}/></div>)}</div>
    <label className="validation-notes">Session notes<textarea aria-label="Validation session notes" value={report.notes} maxLength={2000} onChange={(e)=>setReport((r)=>({...r,notes:e.target.value}))}/></label>
    <p className="fine-print">{summary.passed} pass · {summary.failed} fail · {summary.blocked} blocked · {summary.not_run} not run · {summary.samples} measured samples</p>
    <div className="outfit-actions"><button onClick={exportReport}><Download size={15}/>Export JSON</button><button onClick={()=>{try{localStorage.setItem('stemcity-webcam-validation',JSON.stringify(report));setMessage('Saved this report in this browser only.');}catch{setMessage('Browser storage is unavailable. Export JSON instead.');}}}>Save report locally</button><button onClick={()=>{try{localStorage.removeItem('stemcity-webcam-validation');}catch{/* Nothing persisted in this browser. */}setReport(createValidationReport());setMessage('In-app validation report cleared.');}}>Clear report</button></div>
    <button className="secondary-button" onClick={()=>{try{const raw=localStorage.getItem('stemcity-webcam-validation');if(!raw){setMessage('No saved report in this browser.');return;}setReport(parseValidationReport(raw));setMessage('Loaded your saved report.');}catch{setMessage('The saved report could not be read.');}}}>Load saved report</button>
    {message&&<p role="status" className="fine-print">{message}</p>}
  </aside>;
}
