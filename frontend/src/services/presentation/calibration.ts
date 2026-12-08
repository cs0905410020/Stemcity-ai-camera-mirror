import type {Calibration,CoachingFrame,CoachTargets,GazeDirection} from '@/types/presentation';
const average=(values:number[])=>values.reduce((sum,x)=>sum+x,0)/values.length;
export class FaceCalibrationService {
  private samples:{frame:CoachingFrame;time:number}[]=[];
  reset(){this.samples=[];}
  add(frame:CoachingFrame|null,time:number,minimumQuality=.55){if(!frame?.gaze.available||frame.gaze.quality===null||frame.gaze.quality<minimumQuality||!frame.head)return this.samples.length;this.samples.push({frame,time});if(this.samples.length>120)this.samples.shift();return this.samples.length;}
  finish(primary_id:number|null):Calibration {
    if(this.samples.length<20||this.samples.at(-1)!.time-this.samples[0].time<2000)throw new Error('Keep a comfortable camera-facing gaze for at least two seconds with 20 valid samples. Blink naturally.');
    const frames=this.samples.map((s)=>s.frame),xs=frames.map((f)=>f.gaze.horizontal!),ys=frames.map((f)=>f.gaze.vertical!);const horizontal=average(xs),vertical=average(ys);
    if(Math.sqrt(average(xs.map((x)=>(x-horizontal)**2)))>.08||Math.sqrt(average(ys.map((y)=>(y-vertical)**2)))>.2)throw new Error('Calibration varied too much. Keep still, check lighting/eyewear, and try again.');
    const posture=frames.filter((f)=>f.posture.available),torso=posture.map((f)=>f.posture.torso_tilt).filter((x):x is number=>x!=null),forward=posture.map((f)=>f.posture.forward_proxy).filter((x):x is number=>x!=null);
    return {horizontal,vertical,yaw:average(frames.map((f)=>f.head!.yaw)),pitch:average(frames.map((f)=>f.head!.pitch)),roll:average(frames.map((f)=>f.head!.roll)),shoulder:posture.length?average(posture.map((f)=>f.posture.shoulder_tilt!)):0,torso:torso.length?average(torso):null,forward:forward.length?average(forward):null,primary_id,created_at:Date.now(),samples:frames.length};
  }
}
export function gazeDirection(frame:CoachingFrame|null,calibration:Calibration|null,targets:CoachTargets):GazeDirection {
  if(!calibration||targets.opaque_eyewear||!frame?.gaze.available||frame.gaze.quality===null||frame.gaze.quality<targets.minimum_quality||!frame.head)return 'unavailable';
  const x=frame.gaze.horizontal!-calibration.horizontal-targets.camera_x,y=frame.gaze.vertical!-calibration.vertical-targets.camera_y,head=frame.head;
  if(Math.abs(head.yaw-calibration.yaw)>targets.head)return head.yaw>calibration.yaw?'left':'right';
  if(Math.abs(head.pitch-calibration.pitch)>targets.head)return head.pitch>calibration.pitch?'up':'down';
  if(Math.abs(x)>targets.gaze_x)return x>0?'left':'right';
  if(Math.abs(y)>targets.gaze_y)return y>0?'down':'up';
  return 'camera';
}
