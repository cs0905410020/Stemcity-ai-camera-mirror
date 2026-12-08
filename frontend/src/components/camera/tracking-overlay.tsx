'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { useMirror } from '@/stores/mirror';
import { project, POSE_CONNECTIONS } from '@/utils/geometry';
import type { Landmark } from '@/types/tracking';

export function TrackingOverlay({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext('2d'), video = videoRef.current;
      if (!ctx) return;
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
      const { result, showFace, showPose,objectFit } = useMirror.getState();
      if (!result || !video?.videoWidth) return;
      const point = (p: Landmark) => project(p.x, p.y, width, height, video.videoWidth, video.videoHeight,true,objectFit);
      const visible = (p: Landmark | undefined): p is Landmark => !!p && (p.visibility === null || p.visibility > 0.5);
      if (showPose) {
        ctx.strokeStyle = '#a7dace'; ctx.lineWidth = 2; ctx.shadowColor = '#a7dace'; ctx.shadowBlur = 8;
        for (const [a, b] of POSE_CONNECTIONS) {
          const pa = result.pose[a], pb = result.pose[b];
          if (!visible(pa) || !visible(pb)) continue;
          const start = point(pa), end = point(pb);
          ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
        }
        ctx.fillStyle = '#e5fff6';
        for (const p of result.pose) if (visible(p)) { const q = point(p); ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, Math.PI * 2); ctx.fill(); }
      }
      if (showFace) {
        ctx.shadowBlur = 0; ctx.fillStyle = '#d9d5ef99';
        for (const p of result.face) { const q = point(p); ctx.beginPath(); ctx.arc(q.x, q.y, 1.25, 0, Math.PI * 2); ctx.fill(); }
      }
    };
    const unsubscribe = useMirror.subscribe(draw);
    const observer = new ResizeObserver(draw); observer.observe(canvas);
    const video = videoRef.current;
    video?.addEventListener('loadedmetadata', draw);
    draw();
    return () => { unsubscribe(); observer.disconnect(); video?.removeEventListener('loadedmetadata', draw); };
  }, [videoRef]);
  return <canvas ref={canvasRef} className="tracking-canvas" aria-label="Live face and body landmarks" />;
}
