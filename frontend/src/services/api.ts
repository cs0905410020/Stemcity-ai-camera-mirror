export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000';
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? `${API_URL.replace(/^http/, 'ws')}/ws/tracking`;
export interface Preferences { show_face: boolean; show_pose: boolean; tracking_fps: number }
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api/v1${path}`, { ...init, signal: init?.signal ? AbortSignal.any([init.signal,AbortSignal.timeout((path==='/assistant/chat'||path==='/presentation/interview/start'||path.endsWith('/analyze'))?25000:5000)]) : AbortSignal.timeout((path==='/assistant/chat'||path==='/presentation/interview/start'||path.endsWith('/analyze'))?25000:5000), headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (!response.ok) throw new Error(`API request failed (${response.status})`);
  return response.json() as Promise<T>;
}
