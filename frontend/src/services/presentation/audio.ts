import {acquireMicrophone} from '@/services/assistant/microphone-session';
import type {AudioSample} from '@/types/presentation';
export function audioMeasurement(data:Float32Array,rate:number,noise:number|null,time:number):AudioSample {
  const mean=data.reduce((a,b)=>a+b,0)/Math.max(1,data.length);let energy=0,clipped=0;for(const sample of data){energy+=(sample-mean)**2;if(Math.abs(sample)>.98)clipped++;}const rms=Math.sqrt(energy/Math.max(1,data.length)),db=Math.max(-100,20*Math.log10(Math.max(1e-5,rms)));const voiced=noise!==null&&db>Math.max(-55,noise+10);let pitch:number|null=null,quality:number|null=null;
  if(voiced&&data.length>=512){const min=Math.floor(rate/500),max=Math.min(Math.floor(rate/60),data.length/2);let best=0,bestLag=0;for(let lag=min;lag<max;lag++){let dot=0,a=0,b=0;for(let i=0;i<data.length-lag;i+=2){const x=data[i]-mean,y=data[i+lag]-mean;dot+=x*y;a+=x*x;b+=y*y;}const value=dot/Math.sqrt(Math.max(1e-12,a*b));if(value>best){best=value;bestLag=lag;}}if(best>.85&&bestLag){pitch=rate/bestLag;quality=best;}}
  return {time,db,noise,voiced,pitch,pitch_quality:quality,clipping:clipped/Math.max(1,data.length),calibrated:noise!==null};
}
export class AudioAnalysisService {
  stream:MediaStream|null=null;private context:AudioContext|null=null;private node:ScriptProcessorNode|null=null;private release:(()=>void)|null=null;private disposed=false;private calibration:number[]=[];private noise:number|null=null;private calibrationStart=0;
  async start(onSample:(sample:AudioSample)=>void,onPcm:(samples:Float32Array,rate:number)=>void,excluded:()=>boolean,onStopped:()=>void){
    this.release=acquireMicrophone(()=>{this.stop();onStopped();});
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone access needs localhost/HTTPS.');
    const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});if(this.disposed){stream.getTracks().forEach((t)=>t.stop());return;}
    this.stream=stream;this.context=new AudioContext({sampleRate:16000});const source=this.context.createMediaStreamSource(stream),node=this.context.createScriptProcessor(2048,1,1);this.node=node;this.calibrationStart=performance.now();
    node.onaudioprocess=(event)=>{if(excluded())return;const samples=event.inputBuffer.getChannelData(0),now=performance.now();const measured=audioMeasurement(samples,this.context!.sampleRate,this.noise,now);
      if(this.noise===null){this.calibration.push(measured.db);if(now-this.calibrationStart>=1800&&this.calibration.length>=10){const sorted=[...this.calibration].sort((a,b)=>a-b);this.noise=sorted[Math.floor(sorted.length*.3)];}onSample(measured);return;}
      onSample(measured);onPcm(new Float32Array(samples),this.context!.sampleRate);
    };source.connect(node);node.connect(this.context.destination);stream.getAudioTracks()[0]?.addEventListener('ended',()=>{this.stop();onStopped();});await this.context.resume();
  }
  recalibrate(){this.noise=null;this.calibration=[];this.calibrationStart=performance.now();}
  stop(){this.disposed=true;this.release?.();this.release=null;if(this.node){this.node.onaudioprocess=null;this.node.disconnect();this.node=null;}this.stream?.getTracks().forEach((t)=>t.stop());this.stream=null;void this.context?.close();this.context=null;}
}
