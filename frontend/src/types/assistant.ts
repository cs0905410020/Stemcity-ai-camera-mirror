import registry from '../../../shared/api-contracts/commands.json';
import type {MirrorMode} from './assets';
export const COMMANDS=registry.commands;
export type Intent=typeof registry.commands[number]['intent'];
export interface MirrorAction {intent:Intent;parameters:Record<string,string|number|boolean>}
export interface ConversationContext {mode:string;lastAction:MirrorAction|null;pending:MirrorAction|null;occasion:string;preferences:string;lookCount:number;language:'en'|'hi'|'auto'}
export interface AssistantSettings {language:'en'|'hi'|'auto';stt_provider:'text'|'browser'|'whisper';tts_provider:'browser'|'local'|'none';llm_provider:'none'|'ollama'|'external';voice:string;speed:number;volume:number;wake_phrase_enabled:false;local_only:boolean;external_processing_consent:boolean;persist_history:boolean}
export const DEFAULT_ASSISTANT_SETTINGS:AssistantSettings={language:'en',stt_provider:'text',tts_provider:'browser',llm_provider:'none',voice:'',speed:1,volume:.8,wake_phrase_enabled:false,local_only:true,external_processing_consent:false,persist_history:false};
export interface AssistantMessage {id:string;role:'user'|'assistant';text:string}
export interface CommandPorts {ai?:(action:MirrorAction)=>Promise<string>;practice?:(action:MirrorAction)=>Promise<string>;navigate:(mode:MirrorMode)=>void;camera:(enabled:boolean)=>Promise<boolean>;fullscreen:(enabled:boolean)=>Promise<boolean>;controls:(enabled:boolean)=>void;capture:()=>Promise<unknown>;assistant:(operation:string)=>void|Promise<void>;swapComparison:()=>void}
