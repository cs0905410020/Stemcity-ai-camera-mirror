'use client';
import {useEffect,useState} from 'react';
import {api} from '@/services/api';
export function SpeechProviderStatus(){
  const [status,setStatus]=useState('Checking optional backend providers…');
  useEffect(()=>{const controller=new AbortController();api<{stt:{whisper:boolean};tts:{local:boolean};llm:{external:boolean}}>('/assistant/providers',{signal:controller.signal}).then((p)=>setStatus(`Whisper: ${p.stt.whisper?'enabled':'disabled'} · Local TTS: ${p.tts.local?'enabled':'disabled'} · External LLM: ${p.llm.external?'configured':'not configured'}. Provider presence does not verify model/device readiness.`)).catch(()=>{if(!controller.signal.aborted)setStatus('Backend provider status unavailable. Cached local commands and text input remain available.');});return()=>controller.abort();},[]);
  return <p className="fine-print" role="status">{status}</p>;
}
