// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useCamera, cameraError } from './use-camera';
afterEach(() => vi.restoreAllMocks());
it('switches physical device constraints and releases old and unmounted tracks', async () => {
  const stopA=vi.fn(), stopB=vi.fn();
  const track=(stop: () => void,id:string) => ({stop,getSettings:()=>({deviceId:id}),addEventListener:vi.fn()});
  const a=track(stopA,'a'), b=track(stopB,'b');
  const stream=(t:typeof a)=>({getTracks:()=>[t],getVideoTracks:()=>[t]});
  const getUserMedia=vi.fn().mockResolvedValueOnce(stream(a)).mockResolvedValueOnce(stream(b));
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia,enumerateDevices:vi.fn().mockResolvedValue([{deviceId:'a',kind:'videoinput'},{deviceId:'b',kind:'videoinput'}]),addEventListener:vi.fn(),removeEventListener:vi.fn()}});
  const {result,unmount}=renderHook(()=>useCamera());
  await act(async()=>{await result.current.start();});
  await waitFor(()=>expect(result.current.active).toBe(true));
  await act(async()=>{await result.current.switchCamera('b');});
  expect(stopA).toHaveBeenCalledOnce();
  expect(getUserMedia.mock.calls[1][0].video.deviceId).toEqual({exact:'b'});
  expect(result.current.session).toBe(2);
  unmount(); expect(stopB).toHaveBeenCalledOnce();
});
it('discards a pending permission result after stop', async()=>{
  let resolve!: (stream:unknown)=>void;
  const pending=new Promise((r)=>{resolve=r;}); const stop=vi.fn();
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>pending,enumerateDevices:async()=>[],addEventListener:vi.fn(),removeEventListener:vi.fn()}});
  const {result}=renderHook(()=>useCamera());
  let starting!: Promise<void>;
  act(()=>{starting=result.current.start();}); act(()=>result.current.stop());
  await act(async()=>{resolve({getTracks:()=>[{stop}]}); await starting;});
  expect(stop).toHaveBeenCalledOnce(); expect(result.current.active).toBe(false);
});
it('provides actionable permission and device errors',()=>{
  expect(cameraError(new DOMException('denied','NotAllowedError'))).toContain('permission denied');
  expect(cameraError(new DOMException('missing','NotFoundError'))).toContain('No camera');
});
