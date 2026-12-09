'use client';
import { useEffect, type RefObject } from 'react';
import { WS_URL } from '@/services/api';
import { useMirror } from '@/stores/mirror';
import type { TrackingResult } from '@/types/tracking';
import { useLandmarkSmoothing } from './use-landmark-smoothing';

export function useTracking(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean, sessionKey = 0) {
  const targetFps = useMirror((s) => s.trackingFps);
  const segmentation = useMirror((s) => s.occlusion);
  const smoother = useLandmarkSmoothing();
  useEffect(() => {
    const update = useMirror.getState().update;
    smoother.reset();
    if (!enabled) { update({ connection: 'offline', result: null, fps: 0, error: null }); return; }
    let disposed = false, socket: WebSocket | null = null, reconnect: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0, pendingId: number | null = null, sentAt = 0, frameId = 0, lastSent = 0, lastResult = 0, encoding = false;
    let terminal = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const connect = () => {
      if (disposed) return;
      update({ connection: attempts ? 'reconnecting' : 'connecting', error: null });
      const current = new WebSocket(WS_URL); socket = current;
      current.onopen = () => { if (disposed) return; pendingId = null; update({ connection: 'connected', error: null }); };
      current.onmessage = (event) => {
        if (disposed) return;
        try {
          const data = JSON.parse(event.data) as TrackingResult | { type: 'error'; detail: string; frame_id: number };
          if (data.frame_id !== pendingId) return;
          pendingId = null;
          if (data.type === 'error') { update({ error: data.detail, result: null }); return; }
          if (!Array.isArray(data.face) || !Array.isArray(data.pose) || !data.models) throw new Error('Invalid tracking result');
          const now = performance.now();
          if (now - data.timestamp > 1200) { smoother.reset(); update({ result: null, fps: 0 }); return; }
          update({ result: smoother.push(data), receivedAt: now, roundTripMs: Math.round(now - data.timestamp), error: null, fps: lastResult ? Math.round(1000 / (now - lastResult)) : 0 });
          lastResult = now; attempts = 0;
        } catch { update({ error: 'Invalid tracking response received.', result: null }); current.close(1002); }
      };
      current.onerror = () => { if (!disposed) update({ error: 'Tracking backend unavailable. Check that FastAPI is running.' }); };
      current.onclose = (event) => {
        if (disposed) return;
        pendingId = null;
        smoother.reset();
        terminal = [1008, 1009, 1002].includes(event.code);
        update({ connection: terminal ? 'error' : 'reconnecting', result: null, fps: 0, error: terminal ? `Tracking rejected (${event.code}). Check origin and frame configuration.` : 'Tracking disconnected. Reconnecting automatically…' });
        if (!terminal) reconnect = setTimeout(connect, Math.min(1000 * 2 ** attempts++, 15000));
      };
    };
    connect();
    const timer = setInterval(() => {
      const video = videoRef.current, now = performance.now();
      if (lastResult && now - lastResult > 700 && useMirror.getState().result) { smoother.reset(); update({ result: null, fps: 0 }); }
      if (pendingId !== null && now - sentAt > 15000) { socket?.close(); return; }
      if (document.hidden || !video || video.readyState < 2 || !video.videoWidth || !ctx || socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > 0 || pendingId !== null || encoding || now - lastSent < 1000 / targetFps) return;
      const scale = Math.min(640 / video.videoWidth, 480 / video.videoHeight, 1);
      canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
      try { ctx.drawImage(video, 0, 0, canvas.width, canvas.height); }
      catch { update({error:'Camera frame unavailable. Restart the camera.',result:null});return; }
      encoding = true;
      const current = socket;
      canvas.toBlob(async (blob) => {
        try {
          if (!blob) return;
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
          if (disposed || current !== socket || current.readyState !== WebSocket.OPEN) return;
          pendingId = frameId++; sentAt = lastSent = performance.now();
          const preferences=useMirror.getState();
          current.send(JSON.stringify({ coaching:preferences.coaching,hands:preferences.hands,type: 'frame', frame_id: pendingId, timestamp: sentAt, image: btoa(binary), segmentation }));
        } catch { if(!disposed)update({error:'Camera frame encoding failed. Restart the camera.',result:null}); }
        finally { encoding = false; }
      }, 'image/jpeg', 0.65);
    }, 16);
    return () => {
      disposed = true; clearInterval(timer); clearTimeout(reconnect); socket?.close(1000);
      update({ connection: 'offline', result: null, fps: 0 });
    };
  }, [enabled, targetFps, videoRef, smoother, sessionKey, segmentation]);
}
