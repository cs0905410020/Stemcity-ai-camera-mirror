'use client';
import {useEffect,useRef} from 'react';
import {AudioAnalysisService} from '@/services/presentation/audio';
import {usePresentationStore} from '@/stores/presentation';
import {useAssistantStore} from '@/stores/assistant';
import {pcmWav,transcribeAudio,BrowserSpeechToText,type SpeechToTextProvider} from '@/services/assistant/speech';
export function useAudioAnalysis(){
  const excludeUntil=useRef(0);const completion=useRef<Promise<void>|null>(null);const engine=useRef<AudioAnalysisService|null>(null),request=useRef<AbortController|null>(null),chunks=useRef<Float32Array[]>([]),sampleCount=useRef(0),rate=useRef(16000),busy=useRef(false),speech=useRef<SpeechToTextProvider|null>(null),token=useRef(0);
  const fail=(error:unknown)=>usePresentationStore.getState().update({error:error instanceof Error?error.message:String(error)});
  const flush=async():Promise<void>=>{
    if(completion.current){await completion.current;if(chunks.current.length)await flush();return;}
    const s=usePresentationStore.getState();if(!s.transcribe||!chunks.current.length)return;
    const audio=pcmWav(chunks.current,rate.current);chunks.current=[];sampleCount.current=0;
    const generation=token.current,controller=new AbortController();request.current=controller;busy.current=true;
    const pending=transcribeAudio(audio,s.settings.language,controller.signal).then((text)=>{
      if(generation!==token.current)return;
      const current=usePresentationStore.getState(),next=[current.transcript,text].filter(Boolean).join(' ').slice(0,16000);
      current.engine?.setTranscript(next,false,null,true);current.update({transcript:next,transcriptReviewed:false,recognitionConfidence:null});
    }).catch((error)=>{if(!controller.signal.aborted)fail(error);}).finally(()=>{if(completion.current===pending){completion.current=null;busy.current=false;}});
    completion.current=pending;await pending;
  };
  const stop=()=>{token.current++;request.current?.abort();completion.current=null;busy.current=false;speech.current?.cancel();speech.current=null;engine.current?.stop();engine.current=null;chunks.current=[];sampleCount.current=0;usePresentationStore.getState().update({microphoneActive:false,microphonePending:false,audio:null,audioStream:null,recognitionConfidence:null});};
  const start=async()=>{stop();const generation=token.current;const service=new AudioAnalysisService();engine.current=service;usePresentationStore.getState().update({microphonePending:true,error:null});const timer=setTimeout(()=>{if(generation===token.current){stop();fail(new Error('Microphone did not respond within 10 seconds. Check browser/OS permissions.'));}},10000);try{await service.start((audio)=>usePresentationStore.getState().update({audio}), (pcm,sampleRate)=>{const s=usePresentationStore.getState();if(s.status!=='running'||!s.transcribe)return;rate.current=sampleRate;if(sampleCount.current+pcm.length<=sampleRate*28){chunks.current.push(pcm);sampleCount.current+=pcm.length;}if(sampleCount.current>=sampleRate*27)void flush();},()=>{return performance.now()<excludeUntil.current||useAssistantStore.getState().status==='speaking';},()=>usePresentationStore.getState().update({microphoneActive:false,audioStream:null,audio:null}));if(generation!==token.current)return null;usePresentationStore.getState().update({microphoneActive:true,microphonePending:false,audioStream:service.stream});return service.stream;}catch(e){service.stop();if(generation===token.current){usePresentationStore.getState().update({microphonePending:false,microphoneActive:false});fail(e);}return null;}finally{clearTimeout(timer);}};
  const browserTranscription=async()=>{if(usePresentationStore.getState().audioStream)throw new Error('Stop local audio/recording first. Browser recognition owns its own microphone; simultaneous local audio analysis is disabled to prevent duplicate input pipelines.');stop();const s=usePresentationStore.getState();const provider=new BrowserSpeechToText({...useAssistantStore.getState().settings,language:s.settings.language});speech.current=provider;const generation=token.current;await provider.start((text,final)=>{if(generation!==token.current||useAssistantStore.getState().status==='speaking')return;if(final){const current=usePresentationStore.getState(),next=[current.transcript,text].filter(Boolean).join(' ').slice(0,16000);current.engine?.setTranscript(next,false,current.recognitionConfidence,true);current.update({transcript:next,transcriptReviewed:false});}},fail,()=>usePresentationStore.getState().update({microphoneActive:false}),(recognitionConfidence)=>usePresentationStore.getState().update({recognitionConfidence}));s.update({microphoneActive:true});};
  useEffect(()=>{const cancellation=token;const unsubscribe=useAssistantStore.subscribe((s,previous)=>{if(s.status==='speaking'){speech.current?.cancel();excludeUntil.current=Infinity;}else if(previous.status==='speaking')excludeUntil.current=performance.now()+350;});const presentation=usePresentationStore.subscribe((s,previous)=>{if(s.status==='ended'&&previous.status!=='ended')stop();});return()=>{presentation();unsubscribe();cancellation.current++;request.current?.abort();speech.current?.cancel();engine.current?.stop();};},[]);
  return {start,stop,flush,browserTranscription,recalibrate:()=>engine.current?.recalibrate()};
}
