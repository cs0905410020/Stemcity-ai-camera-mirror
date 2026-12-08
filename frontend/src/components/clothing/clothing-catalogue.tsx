'use client';
import { ChevronLeft, ChevronRight, RotateCcw, Shirt, X } from 'lucide-react';
import { useTryOnStore } from '@/stores/tryon';
import { assetUrl } from '@/services/clothing';
import { CATEGORY_LABELS, type Category } from '@/types/clothing';
import { ColorPicker, GarmentAdjustmentControls, PatternSelector } from './customization';
export function ClothingSelector() {
  const { items, category, selected, select } = useTryOnStore();
  const available = items.filter((item) => category === 'all' || item.category === category);
  return <div className="garment-grid" aria-label="Clothing items">{available.map((item) => <button className={`garment-tile ${selected?.id === item.id ? 'selected' : ''}`} key={item.id} onClick={() => select(item)} aria-pressed={selected?.id === item.id}>
    <img src={assetUrl(item.thumbnail_path)} alt="" loading="lazy" /><span>{item.name}</span></button>)}{!available.length && <p className="fine-print">No active garments in this category.</p>}</div>;
}
export function ClothingCatalogue({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) {
  const { category, setCategory, selected, select, reset, cycle, assetError, assetLoading } = useTryOnStore();
  return <section className="clothing-catalogue" aria-label="Virtual wardrobe"><div className="card-heading"><Shirt size={20} /><h3>Virtual wardrobe</h3><span className="status-pill">2D PREVIEW</span></div>
    <div className="category-tabs" aria-label="Clothing categories">{(['all', ...Object.keys(CATEGORY_LABELS)] as const).map((key) => <button key={key} aria-pressed={category === key} onClick={() => setCategory(key as Category | 'all')}>{key === 'all' ? 'All' : CATEGORY_LABELS[key as Category]}</button>)}</div>
    {loading && <p role="status" className="fine-print">Loading your wardrobe…</p>}{error && <div className="catalogue-error" role="alert">{error}<button onClick={retry}>Retry</button></div>}
    {!loading && <ClothingSelector />}
    <div className="outfit-actions"><button onClick={() => cycle(-1)} aria-label="Previous outfit"><ChevronLeft size={18} /></button><button onClick={() => cycle(1)} aria-label="Next outfit"><ChevronRight size={18} /></button><button onClick={reset} disabled={!selected} aria-label="Reset outfit"><RotateCcw size={17} /></button><button onClick={() => select(null)} disabled={!selected} aria-label="Remove clothing"><X size={18} /></button></div>
    {selected && <><ColorPicker /><PatternSelector /><GarmentAdjustmentControls /></>}
    {assetLoading && <p className="fine-print" role="status">Preparing garment…</p>}{assetError && <p className="catalogue-error" role="alert">{assetError}</p>}
    <p className="fine-print">Landmark-based 2D illustration. Fit, fabric drape and depth are approximate.</p>
  </section>;
}
