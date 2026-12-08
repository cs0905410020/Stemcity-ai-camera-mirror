import type {CameraDiagnostics} from '@/hooks/use-camera-diagnostics';
export const VALIDATION_CHECKS=[
  ['permission','Permission allow/deny and error handling'],['switching','Select and switch physical cameras'],['mirror','Live horizontally mirrored video'],['tracking','Real face/body tracking and alignment'],['clothing','Clothing position, scale and capture'],['face_styles','Hair, beard, moustache and eyewear alignment'],['accessories','Accessories and simultaneous layers'],['movement','Head turns, tilt, near/far movement'],['lighting','Bright, dim and uneven lighting'],['partial','Partial visibility and safe overlay hiding'],['recovery','Tracking loss and recovery'],['primary','Multiple people and primary continuity'],['layout','Portrait, landscape and fullscreen'],['capture','Combined capture, retake, local save and delete'],['restart','Camera restart and WebSocket reconnection'],['cleanup','Camera/WebSocket release after stop'],
] as const;
export type CheckId=typeof VALIDATION_CHECKS[number][0];
export type CheckStatus='not-run'|'pass'|'fail'|'blocked';
export interface ValidationEntry {status:CheckStatus;notes:string;recorded_at:string|null}
export interface ValidationReport {version:1;created_at:string;checks:Record<CheckId,ValidationEntry>;samples:CameraDiagnostics[];notes:string;source:'manual-user-reported';}
export function createValidationReport():ValidationReport{return{version:1,created_at:new Date().toISOString(),checks:Object.fromEntries(VALIDATION_CHECKS.map(([id])=>[id,{status:'not-run',notes:'',recorded_at:null}])) as ValidationReport['checks'],samples:[],notes:'',source:'manual-user-reported'};}
export function recordValidation(report:ValidationReport,id:CheckId,status:CheckStatus,notes:string):ValidationReport{return{...report,checks:{...report.checks,[id]:{status,notes,recorded_at:new Date().toISOString()}}};}
export function validationSummary(report:ValidationReport){const checks=Object.values(report.checks);return{passed:checks.filter((x)=>x.status==='pass').length,failed:checks.filter((x)=>x.status==='fail').length,blocked:checks.filter((x)=>x.status==='blocked').length,not_run:checks.filter((x)=>x.status==='not-run').length,samples:report.samples.length};}
export function parseValidationReport(raw:string):ValidationReport {
  if(raw.length>200000)throw new Error('Report too large');
  const data=JSON.parse(raw) as ValidationReport;
  if(data.version!==1||data.source!=='manual-user-reported'||typeof data.notes!=='string'||data.notes.length>2000||!Array.isArray(data.samples)||data.samples.length>120||typeof data.created_at!=='string')throw new Error('Invalid report');
  for(const[id]of VALIDATION_CHECKS){const check=data.checks?.[id];if(!check||!['not-run','pass','fail','blocked'].includes(check.status)||typeof check.notes!=='string'||check.notes.length>500||check.recorded_at!==null&&typeof check.recorded_at!=='string')throw new Error('Invalid check');}
  for(const sample of data.samples){if(typeof sample.camera_active!=='boolean'||typeof sample.sampled_at!=='string')throw new Error('Invalid sample');for(const key of ['camera_fps','tracking_fps','inference_ms','round_trip_ms','render_ms','render_fps','browser_heap_mb'] as const)if(sample[key]!==null&&(typeof sample[key]!=='number'||!Number.isFinite(sample[key])||sample[key]<0))throw new Error('Invalid measurement');}
  return data;
}
