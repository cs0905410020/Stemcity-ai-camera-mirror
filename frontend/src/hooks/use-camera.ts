'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export function cameraError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'NotAllowedError') return 'Camera permission denied. Allow camera access in your browser’s site settings, then try again.';
    if (error.name === 'NotFoundError') return 'No camera found. Connect a webcam and try again.';
    if (error.name === 'NotReadableError') return 'Camera is busy. Close other apps using it and try again.';
    return error.message;
  }
  return 'Could not start the camera. Please try again.';
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = useCallback(() => {
    generation.current++;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false); setPending(false);
  }, []);
  const start = useCallback(async () => {
    if (streamRef.current) return;
    const request = ++generation.current;
    setPending(true); setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires localhost or HTTPS and a supported browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      if (generation.current !== request) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', stop);
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      if (generation.current === request) setActive(true);
    } catch (failure) {
      if (generation.current === request) { stop(); setError(cameraError(failure)); }
    } finally { if (generation.current === request) setPending(false); }
  }, [stop]);
  useEffect(() => stop, [stop]);
  return { videoRef, active, pending, error, start, stop };
}
