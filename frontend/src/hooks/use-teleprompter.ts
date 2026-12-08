'use client';
import {useEffect,type RefObject} from 'react';
import {usePresentationStore} from '@/stores/presentation';
import {scriptMatch} from '@/services/presentation/teleprompter';
export function useTeleprompter(ref:RefObject<HTMLDivElement|null>){
  useEffect(()=>{let previous=performance.now(),lastStep=usePresentationStore.getState().teleprompterStep,lastSpeech='';let frame=0;const tick=(now:number)=>{const s=usePresentationStore.getState(),element=ref.current;if(element){const height=Math.max(0,element.scrollHeight-element.clientHeight);if(s.teleprompterStep!==lastStep){element.scrollTop+=120*(s.teleprompterStep-lastStep);lastStep=s.teleprompterStep;}if(s.followVoice){const key=s.transcript+'|'+s.recognitionConfidence+'|'+s.script;if(key!==lastSpeech){lastSpeech=key;const progress=scriptMatch(s.script,s.transcript,s.recognitionConfidence);if(progress!==null)element.scrollTop=progress*height;}}else if(s.prompterRunning)element.scrollTop+=s.prompterSpeed*Math.min(.2,(now-previous)/1000);const progress=height?element.scrollTop/height:0;if(Math.abs(s.prompterProgress-progress)>.01)s.update({prompterProgress:progress});}previous=now;frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[ref]);
}
