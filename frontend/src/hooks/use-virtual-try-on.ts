'use client';
import { useEffect, useState } from 'react';
import { fetchClothing, configureGarment } from '@/services/clothing';
import { useTryOnStore } from '@/stores/tryon';
export function useVirtualTryOn() {
  const [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null), [retry, setRetry] = useState(0);
  const configuration = useTryOnStore((s) => s.configuration);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchClothing(controller.signal).then((items) => { useTryOnStore.getState().setItems(items); setError(null); })
      .catch(() => { if (!controller.signal.aborted) setError('Catalogue unavailable. Start FastAPI, run migrations and seed the sample clothing.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (!configuration) return;
    const controller = new AbortController();
    const timer = setTimeout(() => { configureGarment(configuration, controller.signal).then(() => setError(null)).catch(() => { if (!controller.signal.aborted) setError('The server could not validate this garment configuration. Local preview remains available.'); }); }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [configuration]);
  return { loading, error, retry: () => setRetry((n) => n + 1) };
}
