import { api, API_URL } from './api';
import type { ClothingItem, GarmentConfiguration } from '@/types/clothing';
export const assetUrl = (path: string) => {
  if (!/^\/assets\/[a-zA-Z0-9_/-]+\.(png|webp|svg)$/.test(path) || path.includes('..') || path.includes('//')) throw new Error('Invalid local asset path');
  return `${API_URL}${path}`;
};
export function fetchClothing(signal?: AbortSignal) { return api<ClothingItem[]>('/clothing?active=true', { signal }); }
export function configureGarment(configuration: GarmentConfiguration, signal?: AbortSignal) {
  return api<{ item: ClothingItem; configuration: GarmentConfiguration }>('/tryon/configure', { method: 'POST', body: JSON.stringify(configuration), signal });
}
