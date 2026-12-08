import {useEffect,useMemo,useRef} from 'react';
import {MirrorCommandExecutor} from '@/services/assistant/executor';
import type {CommandPorts} from '@/types/assistant';
export function useMirrorCommands(ports:CommandPorts){const current=useRef(ports);useEffect(()=>{current.current=ports;},[ports]);const executor=useMemo(()=>new MirrorCommandExecutor(()=>current.current),[]);useEffect(()=>()=>executor.cancel(),[executor]);return executor;}
