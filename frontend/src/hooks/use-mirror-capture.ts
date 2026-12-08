'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
import type {LookSnapshot} from '@/types/snapshot';
import {currentLook} from '@/services/look-configuration';

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Image encoding failed.')), 'image/png'));
}
export function useMirrorCapture(videoRef: RefObject<HTMLVideoElement | null>, engineRef: RefObject<VirtualOverlayRenderer | null>) {
  const [preview, setPreview] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [pending, setPending] = useState(false);
  const urlRef = useRef<string | null>(null), generation = useRef(0);
  const [snapshot,setSnapshot]=useState<LookSnapshot|null>(null);
  const remove = useCallback(() => { generation.current++; if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null; setPreview(null);setSnapshot(null); setPending(false); }, []);
  const capture = useCallback(async () => {
    const request = ++generation.current; setPending(true); setError(null);
    try {
      if (!videoRef.current || !engineRef.current) throw new Error('The mirror is not ready. Start your camera first.');
      const pair=typeof engineRef.current.capturePair==='function'?engineRef.current.capturePair(videoRef.current):null;
      const canvas=pair?.customized??engineRef.current.capture(videoRef.current);
      const selection=JSON.parse(JSON.stringify(currentLook().selection));
      const look=JSON.parse(JSON.stringify(currentLook().look)) as LookSnapshot['look'];
      const blob = await canvasBlob(canvas);
      const originalBlob=pair?await canvasBlob(pair.original):undefined;
      if (request !== generation.current) return;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob); setPreview(urlRef.current);
      const captured={id:crypto.randomUUID(),created_at:new Date().toISOString(),blob,originalBlob,width:canvas.width,height:canvas.height,look,selection};setSnapshot(captured);return captured;
    } catch (failure) { if (request === generation.current) setError(failure instanceof Error ? failure.message : 'Capture failed.');return null; }
    finally { if (request === generation.current) setPending(false); }
  }, [videoRef, engineRef]);
  useEffect(() => () => { generation.current++; if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  return { preview, snapshot,error, pending, capture, remove, clearError: () => setError(null) };
}
