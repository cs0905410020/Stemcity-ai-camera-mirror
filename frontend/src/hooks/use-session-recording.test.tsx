// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {useSessionRecording} from './use-session-recording';
afterEach(()=>vi.restoreAllMocks());
it('does not access camera/microphone or create a recorder when recording consent is declined',async()=>{vi.spyOn(window,'confirm').mockReturnValue(false);const audio=vi.fn();const {result}=renderHook(()=>useSessionRecording({current:null},{current:null},audio));await act(async()=>{await result.current.start('both');});expect(audio).not.toHaveBeenCalled();expect(result.current.state).toBe('idle');});
it('reports unsupported recording without inventing media',async()=>{vi.spyOn(window,'confirm').mockReturnValue(true);const original=globalThis.MediaRecorder;vi.stubGlobal('MediaRecorder',undefined);const {result}=renderHook(()=>useSessionRecording({current:null},{current:null},vi.fn()));await expect(result.current.start('video')).rejects.toThrow('unsupported');expect(result.current.url).toBeNull();vi.stubGlobal('MediaRecorder',original);});
