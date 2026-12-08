import {usePresentationStore} from '@/stores/presentation';
import type {MirrorAction} from '@/types/assistant';
import type {usePresentationSession} from '@/hooks/use-presentation-session';
import type {useMockInterview} from '@/hooks/use-mock-interview';
export async function executePracticeCommand(action:MirrorAction,session:ReturnType<typeof usePresentationSession>,interview:ReturnType<typeof useMockInterview>,open:()=>void):Promise<string>{
  const s=usePresentationStore.getState(),operation=String(action.parameters.operation);
  if(action.intent==='teleprompter_control'){
    open();s.update({tab:'Teleprompter',prompterVisible:true});if(operation==='open')return 'Opened the teleprompter. Enter or import a script first.';
    if(!s.script.trim())throw new Error('Enter a teleprompter script before scrolling.');
    if(operation==='scroll')s.update({teleprompterStep:s.teleprompterStep+1});else if(operation==='slower')s.update({prompterSpeed:Math.max(5,s.prompterSpeed-5)});else if(operation==='faster')s.update({prompterSpeed:Math.min(80,s.prompterSpeed+5)});else if(operation==='pause')s.update({prompterRunning:false});else if(operation==='resume')s.update({prompterRunning:true});else throw new Error('Unsupported teleprompter operation.');return operation==='scroll'?'Scrolled the script forward.':`Teleprompter ${operation} applied.`;
  }
  if(action.intent==='interview_control'){
    open();s.update({tab:'Mock Interview'});if(operation==='start'||!s.interview){const value=await interview.start({category:'General HR',role:'',experience:'',industry:'',difficulty:s.settings.difficulty,questions:3});return `Mock interview ready. ${value.question?.text??'No question available.'}`;}
    if(operation==='next'){const value=await interview.next();return value.question?value.question.text:'The interview questions are complete.';}
    if(operation==='question')return s.interview.question?.text??'The interview is complete.';
    throw new Error('Unsupported interview operation.');
  }
  switch(operation){
    case 'start':open();if(['running','paused','preparing'].includes(s.status))throw new Error('A practice session is already active.');s.update({tab:action.parameters.practice==='gaze'?'Eye Contact':'Body Language',settings:{...s.settings,exercise:action.parameters.practice==='gaze'?'Camera-facing gaze':'Public speaking',...(action.parameters.duration?{duration:Number(action.parameters.duration)}:{})}});await session.begin();return usePresentationStore.getState().status==='preparing'?'Preparation countdown started.':'Practice session started.';
    case 'pause':await session.pause();return 'Practice paused.';
    case 'resume':await session.resume();return 'Practice resumed.';
    case 'stop':case 'end':if(!['running','paused','preparing'].includes(s.status))throw new Error('No active practice session.');await session.end();if(usePresentationStore.getState().status!=='ended'&&s.status!=='preparing')throw new Error('The report was not completed. Check the coach error.');return s.status==='preparing'?'Preparation canceled.':'Practice ended. Your report is available.';
    case 'report':if(!s.report)throw new Error('No completed presentation report is available.');open();s.update({tab:'Reports'});return 'Opened your measured presentation report.';
    case 'history':open();s.update({tab:'History'});return 'Opened saved presentation history. Only explicitly saved reports appear.';
    case 'pace':{const metric=s.engine?.summary().metrics.wpm;if(metric?.value==null||metric.valid_seconds<3)throw new Error('Speaking pace is unavailable. Use calibrated local audio plus a reviewed or recognized transcript.');return `Your measured pace is about ${Math.round(metric.value)} words per minute, based on estimated speaking duration.`;}
    case 'fillers':{const metric=s.engine?.summary().metrics.filler_count;if(metric?.value==null)throw new Error('Filler candidates are unavailable until a transcript is provided.');return `The transcript contains ${Math.round(metric.value)} potential filler expressions. Review context before treating them as fillers.`;}
    case 'plan':if(!s.report)throw new Error('Complete a measured practice session before requesting a next exercise.');return `${s.report.recommended_practice.exercise} for ${s.report.recommended_practice.duration} seconds. ${s.report.recommended_practice.focus[0]??'Choose one comfortable goal.'}`;
    default:throw new Error('Unsupported practice operation.');
  }
}
