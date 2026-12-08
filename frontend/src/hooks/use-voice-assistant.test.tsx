// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import {useVoiceAssistant} from './use-voice-assistant';
import {useAssistantStore} from '@/stores/assistant';
import {DEFAULT_ASSISTANT_SETTINGS,type CommandPorts} from '@/types/assistant';
const ports=():CommandPorts=>({navigate:vi.fn(),camera:vi.fn().mockResolvedValue(true),fullscreen:vi.fn().mockResolvedValue(false),controls:vi.fn(),capture:vi.fn(),assistant:vi.fn(),swapComparison:vi.fn()});
beforeEach(()=>useAssistantStore.setState({messages:[],settings:{...DEFAULT_ASSISTANT_SETTINGS,tts_provider:'none'},status:'idle',pending:null,lastAction:null}));
it('confirms camera actions only after execution and does not need the internet',async()=>{const p=ports(),fetcher=vi.spyOn(globalThis,'fetch');const {result,unmount}=renderHook(()=>useVoiceAssistant(p,'mirror'));await act(async()=>{await result.current.send('Camera band karo');});expect(p.camera).toHaveBeenCalledWith(false);expect(fetcher).not.toHaveBeenCalled();expect(useAssistantStore.getState().messages.at(-1)?.text).toBe('Camera stopped.');unmount();fetcher.mockRestore();});
it('reports blocked actions and does not store them as successfully executed',async()=>{const {result}=renderHook(()=>useVoiceAssistant(ports(),'mirror'));await act(async()=>{await result.current.send('Enter fullscreen');});expect(useAssistantStore.getState().messages.at(-1)?.text).toContain('blocked');expect(useAssistantStore.getState().lastAction).toBeNull();});
it('cancels an outstanding result without a false success reply',async()=>{let finish:(value:boolean)=>void=()=>{};const p=ports();p.camera=()=>new Promise((resolve)=>{finish=resolve;});const {result}=renderHook(()=>useVoiceAssistant(p,'mirror'));let pending:Promise<void>;act(()=>{pending=result.current.send('Start the camera');});act(()=>result.current.stop());await act(async()=>{finish(true);await pending;});expect(useAssistantStore.getState().messages.filter((x)=>x.role==='assistant')).toHaveLength(0);});
