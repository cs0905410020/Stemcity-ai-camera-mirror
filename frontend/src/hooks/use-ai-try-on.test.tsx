// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
vi.mock('@/services/ai',()=>({aiRequest:vi.fn(),aiImage:vi.fn(),canvasBlob:vi.fn(),blobData:vi.fn(),downloadAI:vi.fn(),mirrorSession:()=> 'a'.repeat(64)}));
import {aiRequest} from '@/services/ai';
import {useAITryOn} from './use-ai-try-on';
import {useTryOnStore} from '@/stores/tryon';
import type {InferenceJob} from '@/types/ai';
beforeEach(()=>{vi.resetAllMocks();vi.stubGlobal('fetch',vi.fn().mockResolvedValue({}));useTryOnStore.setState({aiJob:null,aiBusy:false,aiResults:[],uploaded:null,selected:null,configuration:null,providers:[]});vi.mocked(aiRequest).mockImplementation(async path=>path==='/ai/providers'?[]:{});});
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it('blocks duplicate generation after a polling failure while the server job remains active',async()=>{const {result,unmount}=renderHook(()=>useAITryOn({current:null},{current:null}));await act(async()=>{});useTryOnStore.getState().updateAI({aiJob:{id:'owned-job',status:'processing'} as InferenceJob,aiBusy:false});await expect(result.current.generate()).rejects.toThrow('already running');expect(aiRequest).not.toHaveBeenCalledWith('/tryon/generate',expect.anything(),expect.anything());unmount();});
it('keeps failed cancellation recoverable and confirms the returned job state on retry',async()=>{const {result,unmount}=renderHook(()=>useAITryOn({current:null},{current:null}));await act(async()=>{});useTryOnStore.getState().updateAI({aiJob:{id:'owned-job',status:'processing'} as InferenceJob});vi.mocked(aiRequest).mockRejectedValueOnce(new Error('network interrupted'));await expect(result.current.cancel()).rejects.toThrow('network interrupted');expect(useTryOnStore.getState().aiJob?.status).toBe('processing');vi.mocked(aiRequest).mockResolvedValueOnce({id:'owned-job',status:'cancelled'});await act(async()=>{await result.current.cancel();});expect(useTryOnStore.getState().aiJob?.status).toBe('cancelled');unmount();});
it('rejects unavailable models and unsafe uploads before media access',async()=>{const {result,unmount}=renderHook(()=>useAITryOn({current:null},{current:null}));await act(async()=>{});await expect(result.current.generate()).rejects.toThrow('provider status');await expect(result.current.upload(new File(['<svg/>'],'payload.svg',{type:'image/svg+xml'}),'shirt')).rejects.toThrow('JPEG, PNG or WebP');unmount();});
