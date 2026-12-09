// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useTracking } from './use-tracking';
import { useMirror } from '@/stores/mirror';
class Socket {
  static OPEN=1; static instances:Socket[]=[];
  readyState=0; bufferedAmount=0;
  onopen:(()=>void)|null=null; onclose:((e:{code:number})=>void)|null=null; onerror:(()=>void)|null=null;
  onmessage:((e:{data:string})=>void)|null=null;
  close=vi.fn(); send=vi.fn();
  constructor(){Socket.instances.push(this);}
}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});
it('reconnects with backoff, invalidates tracking, and stops reconnecting after unmount',()=>{
  vi.useFakeTimers(); Socket.instances=[]; vi.stubGlobal('WebSocket',Socket);
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
  const {unmount}=renderHook(()=>useTracking({current:null},true));
  expect(Socket.instances).toHaveLength(1);
  act(()=>Socket.instances[0].onopen?.()); expect(useMirror.getState().connection).toBe('connected');
  act(()=>Socket.instances[0].onclose?.({code:1006})); expect(useMirror.getState().result).toBeNull();
  act(()=>vi.advanceTimersByTime(1000)); expect(Socket.instances).toHaveLength(2);
  act(()=>Socket.instances[1].onclose?.({code:1006}));
  act(()=>vi.advanceTimersByTime(1000)); expect(Socket.instances).toHaveLength(2);
  act(()=>vi.advanceTimersByTime(1000)); expect(Socket.instances).toHaveLength(3);
  unmount(); act(()=>vi.advanceTimersByTime(20000)); expect(Socket.instances).toHaveLength(3);
  expect(Socket.instances[2].close).toHaveBeenCalled(); expect(useMirror.getState().connection).toBe('offline');
});
it('does not retry a rejected protocol/origin',()=>{
  vi.useFakeTimers();Socket.instances=[];vi.stubGlobal('WebSocket',Socket);
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
  const {unmount}=renderHook(()=>useTracking({current:null},true));
  act(()=>Socket.instances[0].onclose?.({code:1008}));
  act(()=>vi.advanceTimersByTime(20000)); expect(Socket.instances).toHaveLength(1);
  expect(useMirror.getState().connection).toBe('error');unmount();
});
it('bounds in-flight frames, ignores mismatched replies and clears stale tracking',async()=>{
  vi.useFakeTimers();Socket.instances=[];vi.stubGlobal('WebSocket',Socket);
  let now=1000;vi.spyOn(performance,'now').mockImplementation(()=>now);
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn()} as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback=>callback({arrayBuffer:async()=>new Uint8Array([1,2]).buffer} as Blob));
  const ref={current:{readyState:2,videoWidth:1280,videoHeight:720} as HTMLVideoElement};
  const {unmount}=renderHook(()=>useTracking(ref,true));const socket=Socket.instances[0];socket.readyState=1;act(()=>socket.onopen?.());
  await act(async()=>{await vi.advanceTimersByTimeAsync(100);});expect(socket.send).toHaveBeenCalledOnce();
  const sent=JSON.parse(socket.send.mock.calls[0][0]);expect(sent.type).toBe('frame');expect(sent.image).toBe('AQI=');
  act(()=>socket.onmessage?.({data:JSON.stringify({type:'error',frame_id:99,detail:'stale reply'})}));
  await act(async()=>{await vi.advanceTimersByTimeAsync(100);});expect(socket.send).toHaveBeenCalledOnce();
  act(()=>socket.onmessage?.({data:JSON.stringify({type:'tracking',frame_id:sent.frame_id,timestamp:1000,face:[],pose:[],models:{},primary_id:null})}));
  expect(useMirror.getState().result?.frame_id).toBe(sent.frame_id);
  now=1800;await act(async()=>{await vi.advanceTimersByTimeAsync(16);});expect(useMirror.getState().result).toBeNull();unmount();
});
it('handles asynchronous frame encoding failure without an unhandled rejection',async()=>{
  vi.useFakeTimers();Socket.instances=[];vi.stubGlobal('WebSocket',Socket);vi.spyOn(performance,'now').mockReturnValue(1000);
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn()} as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback=>callback({arrayBuffer:async()=>{throw new Error('buffer detached');}} as unknown as Blob));
  const {unmount}=renderHook(()=>useTracking({current:{readyState:2,videoWidth:640,videoHeight:480} as HTMLVideoElement},true));Socket.instances[0].readyState=1;
  await act(async()=>{await vi.advanceTimersByTimeAsync(16);});expect(useMirror.getState().error).toContain('encoding failed');expect(Socket.instances[0].send).not.toHaveBeenCalled();unmount();
});
it('handles a camera frame disappearing during canvas copy',async()=>{
  vi.useFakeTimers();Socket.instances=[];vi.stubGlobal('WebSocket',Socket);vi.spyOn(performance,'now').mockReturnValue(1000);
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:()=>{throw new DOMException('frame lost','InvalidStateError');}} as unknown as CanvasRenderingContext2D);
  const {unmount}=renderHook(()=>useTracking({current:{readyState:2,videoWidth:640,videoHeight:480} as HTMLVideoElement},true));Socket.instances[0].readyState=1;
  await act(async()=>{await vi.advanceTimersByTimeAsync(16);});expect(useMirror.getState().error).toContain('frame unavailable');unmount();
});
