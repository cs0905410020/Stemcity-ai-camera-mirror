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
