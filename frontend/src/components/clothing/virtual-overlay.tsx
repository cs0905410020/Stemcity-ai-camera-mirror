'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { VirtualOverlayRenderer } from '@/services/rendering/virtual-overlay-renderer';
import { useGarmentTransform } from '@/hooks/use-garment-transform';
import {useVirtualOverlay} from '@/hooks/use-virtual-overlay';
import {useMirror} from '@/stores/mirror';
export function VirtualOverlay({ videoRef, engineRef }: { videoRef: RefObject<HTMLVideoElement | null>; engineRef: RefObject<VirtualOverlayRenderer | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const calculateTransform = useGarmentTransform();
  const faceTools=useVirtualOverlay();
  useEffect(() => {
    const canvas = canvasRef.current, video = videoRef.current;
    if (!canvas || !video) return;
    const engine = new VirtualOverlayRenderer(calculateTransform,faceTools); engineRef.current = engine;
    const ctx = canvas.getContext('2d');
    let frame = 0, width = 0, height = 0, dpr = 1;
    const resize = () => {
      ({ width, height } = canvas.getBoundingClientRect()); dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    const draw = (now: number) => {
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, width, height);
        if (!document.hidden && !useMirror.getState().liveComparison&&video.readyState >= 2 && video.videoWidth) engine.render(ctx, video, width, height, now);
        else engine.invalidate();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); engine.dispose(); engineRef.current = null; };
  }, [videoRef, engineRef, calculateTransform,faceTools]);
  return <canvas className="virtual-canvas" ref={canvasRef} aria-label="Virtual clothing overlay" />;
}
