// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('@/services/api',()=>({api:vi.fn()}));
import {api} from '@/services/api';
import {usePresentationSession} from './use-presentation-session';
import {usePresentationStore} from '@/stores/presentation';
import {DEFAULT_PRACTICE} from '@/types/presentation';
beforeEach(()=>{vi.useFakeTimers();usePresentationStore.setState({settings:{...DEFAULT_PRACTICE,gaze:false,preparation:0},busy:false,status:'idle',engine:null,calibration:null,sessionId:null,interview:null,error:null});vi.mocked(api).mockResolvedValue({id:'session-fixture'});});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
it('starts once, pauses/resumes, and waits for pending transcription before report generation',async()=>{const flush=vi.fn().mockResolvedValue(undefined);const {result,unmount}=renderHook(()=>usePresentationSession(flush));await act(async()=>{await result.current.begin();});expect(usePresentationStore.getState().status).toBe('running');await act(async()=>{vi.advanceTimersByTime(1000);});const elapsed=usePresentationStore.getState().engine!.elapsed;await act(async()=>{await result.current.pause();});await act(async()=>{vi.advanceTimersByTime(1000);});expect(usePresentationStore.getState().engine!.elapsed).toBeCloseTo(elapsed);await act(async()=>{await result.current.resume();});await act(async()=>{await result.current.end();});expect(flush).toHaveBeenCalledOnce();expect(usePresentationStore.getState().status).toBe('ended');expect(vi.mocked(api).mock.calls.some(([path])=>path==='/presentation/session/session-fixture/end')).toBe(true);unmount();});
it('requires gaze calibration before a gaze session',async()=>{usePresentationStore.setState({settings:DEFAULT_PRACTICE});const {result}=renderHook(()=>usePresentationSession());await expect(result.current.begin()).rejects.toThrow('Calibrate');expect(api).not.toHaveBeenCalled();});
it('runs a preparation countdown before creating the timed session',async()=>{usePresentationStore.setState({settings:{...DEFAULT_PRACTICE,gaze:false,preparation:2}});const {result}=renderHook(()=>usePresentationSession());await act(async()=>{await result.current.begin();});expect(usePresentationStore.getState().status).toBe('preparing');expect(api).not.toHaveBeenCalled();await act(async()=>{vi.advanceTimersByTime(2100);await Promise.resolve();});expect(api).toHaveBeenCalledWith('/presentation/session/start',expect.anything());});
