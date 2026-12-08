import type {AudioSample,Calibration,CoachTargets,GazeDirection,Metric,PracticeEnd,PracticeSettings} from '@/types/presentation';
import type {TrackingResult} from '@/types/tracking';
import {gazeDirection} from './calibration';
import {analyzeSpeech,wordsPerMinute,type SpeechSummary} from './speech-analysis';
class Accumulator {
  duration=0;samples=0;sum=0;squares=0;minimum=Infinity;maximum=-Infinity;
  add(value:number,dt:number,sample=true){if(!Number.isFinite(value)||dt<=0)return;this.duration+=dt;this.sum+=value*dt;this.squares+=value*value*dt;this.minimum=Math.min(this.minimum,value);this.maximum=Math.max(this.maximum,value);if(sample)this.samples++;}
  get mean(){return this.duration?this.sum/this.duration:null;}
  get deviation(){return this.duration?Math.sqrt(Math.max(0,this.squares/this.duration-(this.mean??0)**2)):null;}
}
export class PresentationMetricsService {
  elapsed=0;directions:Record<GazeDirection,number>={camera:0,left:0,right:0,up:0,down:0,unavailable:0};
  direction:GazeDirection='unavailable';guidance='Calibrate before gaze practice. Blink naturally and take comfortable breaks.';
  private last:number|null=null;private previousFrame=-1;private previousAudio=-1;private samples:Record<string,Accumulator>={};
  private away=false;private awayRun=0;private awayCount=0;private gazeRun=0;private bouts:number[]=[];private candidate:GazeDirection='unavailable';private candidateSeconds=0;
  private priorPose:{x:number;time:number}|null=null;private priorWrists:{x:number;y:number}[]=[];private moving=false;private handMoving=false;private movements=0;private handMovements=0;private reversals=0;private wristDirection=0;private gestureSeconds=0;private gestureRange=0;
  private voiced=false;private pauseRun=0;private pauseDurations:number[]=[];private hasSpoken=false;private spoken=0;private audioSeconds=0;
  private lastCue=0;private cueCandidate='';private cueSeconds=0;private smoothed:{x:number;y:number}|null=null;
  private textCache:{key:string;summary:SpeechSummary}|null=null;
  private speechSummary(){const key=this.transcript+'|'+this.settings.language+'|'+(this.fillerDictionary?.join(',')??'');if(this.textCache?.key===key)return this.textCache.summary;const summary=analyzeSpeech(this.transcript,this.settings.language,this.fillerDictionary);this.textCache={key,summary};return summary;}
  transcript='';transcriptReviewed=false;recognitionConfidence:number|null=null;fillerDictionary:string[]|undefined;
  trends:Record<string,number|null>[]=[];private lastTrend=0;private wordWindows:{time:number;words:number}[]=[];
  constructor(readonly settings:PracticeSettings,public calibration:Calibration|null,readonly targets:CoachTargets){this.guidance=settings.gaze&&calibration?'Look toward the camera when comfortable. Blink naturally.':'Follow your selected practice goals at a comfortable pace.';}
  resume(now:number){this.last=now;this.previousFrame=-1;this.priorPose=null;this.priorWrists=[];this.direction='unavailable';this.candidate='unavailable';this.smoothed=null;this.away=false;this.awayRun=0;}
  pause(){this.last=null;this.finishGazeBout();this.voiced=false;this.pauseRun=0;}
  private metric(name:string){return this.samples[name]??=new Accumulator();}
  setTranscript(text:string,reviewed=false,confidence:number|null=null,recognized=false){this.transcript=text.slice(0,16000);this.transcriptReviewed=reviewed;this.recognitionConfidence=confidence;if(recognized)this.wordWindows.push({time:this.spoken,words:this.speechSummary().words});if(this.wordWindows.length>120)this.wordWindows.shift();}
  private finishGazeBout(){if(this.gazeRun>0)this.bouts.push(this.gazeRun);this.gazeRun=0;}
  advance(now:number,result:TrackingResult|null,receivedAt:number,audio:AudioSample|null){
    if(this.last===null){this.last=now;return;}
    const rawDt=Math.min((now-this.last)/1000,Math.max(0,this.settings.duration-this.elapsed));this.last=now;if(rawDt<=0)return;
    // Long scheduling gaps count as elapsed but never as observed camera/audio time.
    const dt=Math.min(.25,rawDt);this.elapsed+=rawDt;
    const fresh=!!result&&now-receivedAt<450&&now-result.timestamp<700;
    const frame=fresh?(result.coaching??null):null;const isNew=!!result&&result.frame_id!==this.previousFrame;if(isNew)this.previousFrame=result!.frame_id;
    let measured=frame;
    if(frame?.gaze.available&&isNew){const x=frame.gaze.horizontal!,y=frame.gaze.vertical!;if(!this.smoothed)this.smoothed={x,y};const difference=Math.hypot(x-this.smoothed.x,y-this.smoothed.y);const alpha=Math.min(.85,1-Math.exp(-dt/(difference>.15?.08:.2)));this.smoothed={x:this.smoothed.x+(x-this.smoothed.x)*alpha,y:this.smoothed.y+(y-this.smoothed.y)*alpha};}
    if(!frame?.gaze.available)this.smoothed=null;
    if(frame&&this.smoothed)measured={...frame,gaze:{...frame.gaze,horizontal:this.smoothed.x,vertical:this.smoothed.y}};
    const personChanged=this.calibration?.primary_id!=null&&result?.primary_id!=null&&this.calibration.primary_id!==result.primary_id;
    let direction=this.settings.gaze&&!personChanged?gazeDirection(measured,this.calibration,this.targets):'unavailable';
    if(direction==='unavailable'){this.candidate=direction;this.candidateSeconds=0;this.direction=direction;this.finishGazeBout();this.away=false;this.awayRun=0;}
    else {if(direction===this.candidate)this.candidateSeconds+=dt;else{this.candidate=direction;this.candidateSeconds=0;}if(this.candidateSeconds>=.2||this.direction==='unavailable')this.direction=direction;direction=this.direction;}
    this.directions[direction]+=dt;if(rawDt>dt)this.directions.unavailable+=rawDt-dt;
    if(direction!=='unavailable'){
      this.metric('gaze_percent').add(direction==='camera'?100:0,dt,isNew);this.metric('gaze_quality').add(frame!.gaze.quality!,dt,isNew);
      if(direction==='camera'){this.gazeRun+=dt;this.awayRun=0;this.away=false;}else{this.finishGazeBout();this.awayRun+=dt;if(!this.away&&this.awayRun>=.5){this.awayCount++;this.away=true;}}
      this.metric('gaze_stability').add(measured!.gaze.horizontal!,dt,isNew);
    }
    let postureCue='';const posture=frame?.posture;if(direction!=='unavailable'||this.settings.posture&&posture?.available&&(posture.quality??0)>=this.targets.minimum_quality||this.settings.gestures&&frame?.gestures.available)this.metric('tracking_seconds').add(1,dt,isNew);
    if(this.settings.posture&&posture?.available&&(posture.quality??0)>=this.targets.minimum_quality){
      this.metric('shoulder_tilt').add(posture.shoulder_tilt!,dt,isNew);this.metric('body_stability').add(posture.center_x!,dt,isNew);if(posture.neck_offset!=null)this.metric('neck_offset').add(posture.neck_offset,dt,isNew);if(posture.forward_proxy!=null)this.metric('forward_proxy').add(posture.forward_proxy,dt,isNew);if(posture.torso_tilt!=null)this.metric('torso_tilt').add(posture.torso_tilt,dt,isNew);
      const aligned=Math.abs(posture.shoulder_tilt!-(this.calibration?.shoulder??0))<=this.targets.shoulder;this.metric('shoulder_aligned_percent').add(aligned?100:0,dt,isNew);
      if(!aligned)postureCue='Relax your shoulders or adjust your personalized shoulder target.';
      if(posture.torso_tilt!=null){const torso=Math.abs(posture.torso_tilt-(this.calibration?.torso??0))<=this.targets.torso;this.metric('torso_aligned_percent').add(torso?100:0,dt,isNew);if(!torso)postureCue='Center your body if comfortable.';}
      if(frame?.head){for(const axis of ['roll','yaw','pitch'] as const)this.metric(`head_${axis}`).add(frame.head[axis],dt,isNew);const head=Math.abs(frame.head.roll-(this.calibration?.roll??0))<=this.targets.head;this.metric('head_aligned_percent').add(head?100:0,dt,isNew);if(!head)postureCue='Keep your head comfortably aligned.';}
      if(Math.abs(posture.center_x!-.5)>.25)postureCue='Adjust your standing position to keep your upper body in frame.';
      if(posture.shoulder_width!>.65)postureCue='Move slightly backward if comfortable.';
      if(posture.forward_proxy!=null&&this.calibration?.forward!=null&&Math.abs(posture.forward_proxy-this.calibration.forward)>.7)postureCue='Your relative head/torso depth changed. Check your position; this is an approximate depth proxy.';
      if(isNew){const moving=!!this.priorPose&&Math.abs(posture.center_x!-this.priorPose.x)/Math.max(.05,posture.shoulder_width!)/Math.max(.05,(now-this.priorPose.time)/1000)>this.targets.movement;if(moving&&!this.moving)this.movements++;this.moving=moving;this.priorPose={x:posture.center_x!,time:now};}
    }else{this.priorPose=null;this.moving=false;}
    if(this.settings.gestures&&posture?.available&&frame){
      const wrists=frame.gestures.wrists;const shoulders=result?.pose.length?((result.pose[11]?.y??0)+(result.pose[12]?.y??0))/2:null;if(wrists.length&&shoulders!==null)this.metric('hand_above_shoulders_percent').add(wrists.some((w)=>w.y<shoulders)?100:0,dt,isNew);this.metric('hand_visible_percent').add(wrists.length?100:0,dt,isNew);
      if(isNew){if(wrists.length&&this.priorWrists.length){const before=this.priorWrists.reduce((n,w)=>n+w.x,0)/this.priorWrists.length,after=wrists.reduce((n,w)=>n+w.x,0)/wrists.length,diff=after-before;if(Math.abs(diff)>.02){const direction=Math.sign(diff);if(this.wristDirection&&direction!==this.wristDirection)this.reversals++;this.wristDirection=direction;}}let distance=0;for(const wrist of wrists){const nearest=this.priorWrists.map((p)=>Math.hypot(wrist.x-p.x,wrist.y-p.y));if(nearest.length)distance=Math.max(distance,Math.min(...nearest)/Math.max(.1,posture.shoulder_width!));}const active=distance>.025;if(active&&!this.handMoving)this.handMovements++;this.handMoving=active;if(active)this.gestureSeconds+=dt;this.gestureRange=Math.max(this.gestureRange,distance);this.priorWrists=wrists;}
    }else{this.priorWrists=[];this.handMoving=false;}
    if(this.settings.speech&&audio&&now-audio.time<300&&audio.calibrated){
      const newAudio=audio.time!==this.previousAudio;this.previousAudio=audio.time;this.audioSeconds+=dt;this.metric('volume_dbfs').add(audio.db,dt,newAudio);if(audio.noise!==null)this.metric('noise_dbfs').add(audio.noise,dt,newAudio);this.metric('clipping_percent').add(audio.clipping*100,dt,newAudio);
      if(audio.pitch!==null){this.metric('pitch_hz').add(audio.pitch,dt,newAudio);this.metric('pitch_quality').add(audio.pitch_quality??0,dt,newAudio);}
      if(audio.voiced){this.spoken+=dt;if(!this.voiced&&this.hasSpoken&&this.pauseRun>=.4)this.pauseDurations.push(this.pauseRun);this.pauseRun=0;this.hasSpoken=true;}else if(this.hasSpoken)this.pauseRun+=dt;
      this.voiced=audio.voiced;
    }else{this.voiced=false;this.pauseRun=0;}
    let cue='Follow your selected practice goals at a comfortable pace.';
    if(personChanged&&this.settings.gaze)cue='Primary person changed. Recalibrate before gaze practice.';
    else if(this.settings.gaze&&!frame?.face_visible)cue='Face tracking unavailable. Keep your face within the camera view.';
    else if(direction==='unavailable'&&this.settings.gaze)cue=this.calibration?frame?.gaze.reason??'Gaze unavailable; check lighting, eye visibility or eyewear.':'Calibrate your comfortable camera-facing gaze before practice.';
    else if(this.settings.posture&&!posture?.available)cue='Posture tracking unavailable. Keep both shoulders visible or disable this assessment.';
    else if(postureCue)cue=postureCue;
    else if(direction!=='camera'&&this.settings.gaze)cue='Look toward the camera when comfortable; natural blinks and breaks are welcome.';
    if(audio?.calibrated){if(audio.clipping>.01)cue='Microphone clipping detected. Lower input gain or move back slightly.';else if(audio.noise!==null&&audio.noise>-35)cue='Background noise may affect speech recognition. Recalibrate in a quieter location if possible.';else if(audio.voiced&&audio.db<-42)cue='Move closer to the microphone or speak slightly louder if comfortable.';else if(this.spoken>=10&&this.speechSummary().words>=20&&(wordsPerMinute(this.speechSummary().words,this.spoken)??0)>(this.settings.goals.find((g)=>g.metric==='wpm')?.maximum??160))cue='Your measured pace is above the selected target. Consider a short pause between key points.';}
    this.cooldown(cue,dt,now);
    if(this.elapsed-this.lastTrend>=Math.max(1,this.settings.duration/120)){this.lastTrend=this.elapsed;this.trends.push({second:Math.round(this.elapsed),gaze:this.metric('gaze_percent').mean,posture:this.metric('shoulder_aligned_percent').mean,wpm:wordsPerMinute(this.speechSummary().words,this.spoken),volume:this.metric('volume_dbfs').mean,hands:this.metric('hand_visible_percent').mean});if(this.trends.length>120)this.trends.shift();}
  }
  private cooldown(cue:string,dt:number,now:number){if(cue===this.cueCandidate)this.cueSeconds+=dt;else{this.cueCandidate=cue;this.cueSeconds=0;}if(this.cueSeconds>=1.2&&now-this.lastCue>=8000){this.guidance=cue;this.lastCue=now;}}
  summary():PracticeEnd {
    const metrics:Record<string,Metric>={};const make=(name:string,value:number|null,unit:string,valid:number,samples:number,source:string,confidence:number|null=null)=>{metrics[name]={value,unit,valid_seconds:Math.min(valid,this.elapsed),samples,confidence,source};};
    for(const [name,aggregate]of Object.entries(this.samples)){if(['gaze_quality','pitch_quality','tracking_seconds'].includes(name)||!aggregate.duration)continue;make(name,['gaze_stability','body_stability'].includes(name)?aggregate.deviation:aggregate.mean,name.includes('percent')?'%':name.includes('dbfs')?'dBFS':name==='pitch_hz'?'Hz':['shoulder_tilt','torso_tilt','head_roll','head_yaw','head_pitch'].includes(name)?'degrees':name==='forward_proxy'?'relative model depth':name==='neck_offset'?'shoulder widths':'normalized image ratio',aggregate.duration,aggregate.samples,name.includes('gaze')?'calibrated iris/head geometry':['volume_dbfs','noise_dbfs','clipping_percent','pitch_hz'].includes(name)?'local audio signal':'image-space pose geometry',name.includes('gaze')?this.metric('gaze_quality').mean:null);}
    const tracking=this.samples.tracking_seconds;if(tracking?.duration)make('tracking_seconds',tracking.duration,'seconds',tracking.duration,tracking.samples,'Union of enabled valid gaze/pose observations');
    const gaze=this.samples.gaze_percent;if(gaze?.duration){make('gaze_away_count',this.awayCount,'episodes',gaze.duration,gaze.samples,'Away bouts ≥0.5s; unavailable time excluded');const bouts=[...this.bouts,...(this.gazeRun?[this.gazeRun]:[])];make('gaze_bout_seconds',bouts.length?bouts.reduce((a,b)=>a+b,0)/bouts.length:null,'seconds',gaze.duration,gaze.samples,'Mean observed camera-facing bout');}
    const pose=this.samples.shoulder_aligned_percent;if(pose?.duration)make('body_movement_count',this.movements,'episodes',pose.duration,pose.samples,'Image-space torso movement threshold');
    const gestures=this.samples.hand_visible_percent;if(gestures?.duration){make('wrist_direction_changes',this.reversals,'direction changes',gestures.duration,gestures.samples,'Horizontal wrist-centroid changes >0.02 image widths; not a psychological interpretation');make('hand_movement_count',this.handMovements,'episodes',gestures.duration,gestures.samples,'Pose wrist displacement; not semantic gesture recognition');make('gesture_seconds',this.gestureSeconds,'seconds',gestures.duration,gestures.samples,'Observed wrist movement time');make('gesture_range',this.gestureRange,'shoulder widths',gestures.duration,gestures.samples,'Largest between-sample wrist displacement');}
    const speech=this.speechSummary();const samples=this.samples.volume_dbfs?.samples??0,source=this.transcriptReviewed?'user-reviewed transcript':'recognized text; transcription may be incomplete';
    if(this.settings.speech&&this.transcript.trim()){make('words',speech.words,'words',this.audioSeconds,samples,source,this.recognitionConfidence);make('filler_count',speech.candidate_fillers,'candidates',this.audioSeconds,samples,'Context-limited filler candidates; review individual occurrences');make('repeated_words',speech.repeated_words,'adjacent repeats',this.audioSeconds,samples,source);make('sentence_length',speech.sentence_length,'words/punctuation unit',this.audioSeconds,samples,'Transcript punctuation estimate; not a grammar or clarity assessment');make('wpm',wordsPerMinute(speech.words,this.spoken),'words/min',this.audioSeconds,samples,source,this.recognitionConfidence);make('filler_per100',speech.words?speech.candidate_fillers*100/speech.words:null,'candidates/100 words',this.audioSeconds,samples,source,this.recognitionConfidence);}
    if(this.audioSeconds){make('speaking_seconds',this.spoken,'seconds',this.audioSeconds,samples,'Calibrated local voice-activity estimate');make('silence_seconds',this.audioSeconds-this.spoken,'seconds',this.audioSeconds,samples,'Calibrated local signal threshold');make('pause_count',this.pauseDurations.length,'pauses',this.audioSeconds,samples,'Non-speaking gaps ≥0.4 seconds between voiced intervals');make('pause_seconds',this.pauseDurations.length?this.pauseDurations.reduce((a,b)=>a+b,0)/this.pauseDurations.length:null,'mean seconds',this.audioSeconds,samples,'Observed internal pauses only');make('volume_variation',this.samples.volume_dbfs?.deviation??null,'dBFS standard deviation',this.audioSeconds,samples,'Local relative audio level');}
    const pitch=this.samples.pitch_hz;if(pitch?.duration)make('pitch_range_hz',pitch.maximum-pitch.minimum,'Hz',pitch.duration,pitch.samples,'Autocorrelation periodicity gate; octave errors remain possible',this.samples.pitch_quality?.mean??null);
    if(this.wordWindows.length>2){const rates=this.wordWindows.slice(1).filter((point,i)=>point.time-this.wordWindows[i].time>=3&&point.words>=this.wordWindows[i].words).map((point)=>{const previous=this.wordWindows[this.wordWindows.indexOf(point)-1];return (point.words-previous.words)*60/(point.time-previous.time);});if(rates.length<2)return {actual_duration:Math.min(3600,this.elapsed),metrics,directions:{...this.directions},trends:this.trends,transcript:this.settings.transcripts?this.transcript:null,transcript_reviewed:this.transcriptReviewed};const mean=rates.reduce((a,b)=>a+b,0)/rates.length;make('pace_variation',Math.sqrt(rates.reduce((n,r)=>n+(r-mean)**2,0)/rates.length),'window words/min SD',this.audioSeconds,rates.length,'Recognition-window rate variation, not exact word timing');}
    return {actual_duration:Math.min(3600,this.elapsed),metrics,directions:{...this.directions},trends:this.trends,transcript:this.settings.transcripts?this.transcript:null,transcript_reviewed:this.transcriptReviewed};
  }
}
