// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {useCameraDiagnostics} from './use-camera-diagnostics';
import {api} from '@/services/api';
vi.mock('@/services/api',()=>({api:vi.fn().mockResolvedValue({backend_cpu_percent:null,backend_memory_mb:100,system_cpu_percent:null,system_memory_percent:50,system_memory_used_mb:1000,sampled_at:1})}));
afterEach(()=>{vi.useRealTimers();vi.clearAllMocks();});
it('does no diagnostic polling by default and releases frame callbacks and polling when disabled',async()=>{
  vi.useFakeTimers();
  const video={videoWidth:640,videoHeight:480,requestVideoFrameCallback:vi.fn().mockReturnValue(7),cancelVideoFrameCallback:vi.fn()} as unknown as HTMLVideoElement;
  const ref={current:video};
  const hook=renderHook(({enabled})=>useCameraDiagnostics(ref,true,enabled),{initialProps:{enabled:false}});
  expect(api).not.toHaveBeenCalled();expect(video.requestVideoFrameCallback).not.toHaveBeenCalled();
  await act(async()=>{hook.rerender({enabled:true});});expect(api).toHaveBeenCalledOnce();expect(video.requestVideoFrameCallback).toHaveBeenCalledOnce();
  await act(async()=>{vi.advanceTimersByTime(1000);});expect(api).toHaveBeenCalledTimes(2);
  act(()=>hook.rerender({enabled:false}));expect(video.cancelVideoFrameCallback).toHaveBeenCalledWith(7);
  await act(async()=>{vi.advanceTimersByTime(5000);});expect(api).toHaveBeenCalledTimes(2);hook.unmount();
});
