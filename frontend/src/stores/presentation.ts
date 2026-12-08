import {create} from 'zustand';
import {DEFAULT_PRACTICE,DEFAULT_TARGETS,type AudioSample,type Calibration,type CoachTab,type CoachTargets,type PracticeSettings,type PresentationReport} from '@/types/presentation';
import type {PresentationMetricsService} from '@/services/presentation/metrics';
interface PresentationState {
  interview:import('@/hooks/use-mock-interview').InterviewView|null;recognitionConfidence:number|null;tab:CoachTab;settings:PracticeSettings;targets:CoachTargets;calibration:Calibration|null;calibrating:boolean;calibrationSamples:number;
  busy:boolean;status:'idle'|'preparing'|'running'|'paused'|'ended';preparationRemaining:number;sessionId:string|null;engine:PresentationMetricsService|null;revision:number;error:string|null;report:PresentationReport|null;history:PresentationReport[];
  audio:AudioSample|null;microphoneActive:boolean;microphonePending:boolean;transcript:string;transcriptReviewed:boolean;transcribe:boolean;audioStream:MediaStream|null;
  script:string;prompterVisible:boolean;prompterRunning:boolean;prompterSpeed:number;prompterFont:number;prompterProgress:number;followVoice:boolean;teleprompterStep:number;hiddenMetrics:string[];
  update:(patch:Partial<Omit<PresentationState,'update'>>)=>void;
}
export const usePresentationStore=create<PresentationState>((set)=>({interview:null,recognitionConfidence:null,tab:'Eye Contact',settings:DEFAULT_PRACTICE,targets:DEFAULT_TARGETS,calibration:null,calibrating:false,calibrationSamples:0,busy:false,status:'idle',preparationRemaining:0,sessionId:null,engine:null,revision:0,error:null,report:null,history:[],audio:null,microphoneActive:false,microphonePending:false,transcript:'',transcriptReviewed:false,transcribe:false,audioStream:null,script:'',prompterVisible:false,prompterRunning:false,prompterSpeed:22,prompterFont:24,prompterProgress:0,followVoice:false,teleprompterStep:0,hiddenMetrics:[],update:(patch)=>set(patch)}));
