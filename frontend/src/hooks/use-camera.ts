'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export function cameraError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    if (error.name === 'NotAllowedError') return 'Camera permission denied. Allow camera access in your browser’s site settings, then try again.';
    if (error.name === 'NotFoundError') return 'No camera found. Connect a webcam and try again.';
    if (error.name === 'NotReadableError') return 'Camera is busy. Close other apps using it and try again.';
    if ('message' in error && typeof error.message === 'string') return error.message;
  }
  return 'Could not start the camera. Please try again.';
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [session, setSession] = useState(0);
  const refreshDevices = useCallback(async () => {
    try { const all = await navigator.mediaDevices?.enumerateDevices(); setDevices(all?.filter((d) => d.kind === 'videoinput') ?? []); } catch { /* Permission may be required before labels are available. */ }
  }, []);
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
  const open = useCallback(async (deviceId?: string) => {
    if (streamRef.current) return;
    const request = ++generation.current;
    setPending(true); setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires localhost or HTTPS and a supported browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }) }, audio: false });
      if (generation.current !== request) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (streamRef.current === stream) stop(); });
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      if (generation.current === request) { setActive(true); setSession((n) => n + 1); setSelectedDevice(stream.getVideoTracks()[0]?.getSettings().deviceId ?? ''); await refreshDevices(); }
    } catch (failure) {
      if (generation.current === request) { stop(); setError(cameraError(failure)); }
    } finally { if (generation.current === request) setPending(false); }
  }, [stop, refreshDevices]);
  const start = useCallback(() => open(selectedDevice || undefined), [open, selectedDevice]);
  const switchCamera = useCallback(async (deviceId: string) => {
    setSelectedDevice(deviceId);
    if (streamRef.current) { stop(); await open(deviceId); }
  }, [stop, open]);
  useEffect(() => {
    const media = navigator.mediaDevices;
    void refreshDevices();
    media?.addEventListener('devicechange', refreshDevices);
    return () => { media?.removeEventListener('devicechange', refreshDevices); stop(); };
  }, [stop, refreshDevices]);
  return { videoRef, active, pending, error, start, stop, devices, selectedDevice, switchCamera, refreshDevices, session, isRunning:()=>!!streamRef.current?.getVideoTracks().some((track)=>track.readyState==='live') };
}
