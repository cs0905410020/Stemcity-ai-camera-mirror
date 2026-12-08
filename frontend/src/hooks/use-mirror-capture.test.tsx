// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { canvasBlob, useMirrorCapture } from './use-mirror-capture';
import type { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
afterEach(()=>vi.restoreAllMocks());
it('encodes a composed canvas as PNG and handles failed encoding',async()=>{
  const png=new Blob(['png'],{type:'image/png'});
  const toBlob=vi.fn((callback:BlobCallback)=>callback(png));
  expect(await canvasBlob({toBlob} as unknown as HTMLCanvasElement)).toBe(png);
  expect(toBlob.mock.calls[0]).toHaveLength(2);
  await expect(canvasBlob({toBlob:(cb:BlobCallback)=>cb(null)} as HTMLCanvasElement)).rejects.toThrow('encoding failed');
});
it('captures only through the shared engine and revokes image URLs on delete/unmount',async()=>{
  const revoke=vi.fn();Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:revoke});
  Object.defineProperty(URL,'createObjectURL',{configurable:true,value:vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second')});
  const engine={capture:vi.fn().mockReturnValue({toBlob:(cb:BlobCallback)=>cb(new Blob(['png'],{type:'image/png'}))})};
  const video={} as HTMLVideoElement;
  const {result,unmount}=renderHook(()=>useMirrorCapture({current:video},{current:engine as unknown as VirtualOverlayRenderer}));
  await act(async()=>{await result.current.capture();}); expect(result.current.preview).toBe('blob:first');
  expect(engine.capture).toHaveBeenCalledWith(video);
  act(()=>result.current.remove());expect(revoke).toHaveBeenCalledWith('blob:first');
  expect(result.current.preview).toBeNull();
  await act(async()=>{await result.current.capture();});unmount();expect(revoke).toHaveBeenCalledWith('blob:second');
});
