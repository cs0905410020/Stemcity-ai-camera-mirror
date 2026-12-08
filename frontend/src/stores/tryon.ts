import { create } from 'zustand';
import type { Category, ClothingItem, GarmentConfiguration } from '@/types/clothing';
import type {TryOnMode,AISettings,HardwareReport,ProviderStatus,UploadedGarment,InferenceJob,QualityReport,AIResult} from '@/types/ai';
export const defaultConfiguration = (item: ClothingItem): GarmentConfiguration => ({ clothing_id: item.id, color: item.colors[0] ?? 'White', pattern: item.patterns[0] ?? 'Solid', width: 1, height: 1, offset: { x: 0, y: 0 } });
interface TryOnState {
  baseLayer:{item:ClothingItem;configuration:GarmentConfiguration}|null;
  pinBaseLayer:()=>void;clearBaseLayer:()=>void;
  aiOriginal:boolean;aiCompare:boolean;
  renderingMode:TryOnMode;lightingAdaptation:boolean;aiSettings:AISettings;hardware:HardwareReport|null;providers:ProviderStatus[];uploaded:UploadedGarment|null;aiJob:InferenceJob|null;aiQuality:QualityReport|null;aiResults:AIResult[];aiError:string|null;aiBusy:boolean;
  updateAI:(values:Partial<Pick<TryOnState,'renderingMode'|'lightingAdaptation'|'aiSettings'|'hardware'|'providers'|'uploaded'|'aiJob'|'aiQuality'|'aiResults'|'aiError'|'aiBusy'|'aiOriginal'|'aiCompare'>>)=>void;
  items: ClothingItem[]; category: Category | 'all'; selected: ClothingItem | null; configuration: GarmentConfiguration | null;
  assetError: string | null; assetLoading: boolean;
  setItems: (items: ClothingItem[]) => void;
  setCategory: (category: Category | 'all') => void;
  select: (item: ClothingItem | null) => void;
  customize: (values: Partial<GarmentConfiguration>) => void;
  reset: () => void; cycle: (delta: number) => void;
  setAssetStatus: (loading: boolean, error?: string | null) => void;
}
export const useTryOnStore = create<TryOnState>((set, get) => ({
  baseLayer:null,pinBaseLayer:()=>{const s=get();if(!s.selected||!s.configuration||!['shirt','t-shirt'].includes(s.selected.category))throw new Error('Choose a shirt or T-shirt as the base layer first.');set({baseLayer:{item:structuredClone(s.selected),configuration:structuredClone(s.configuration)}});},clearBaseLayer:()=>set({baseLayer:null}),
  aiOriginal:false,aiCompare:false,
  renderingMode:'live',lightingAdaptation:false,aiSettings:{provider:'local',local_only:true,remote_consent:false,quality:'balanced',seed:42,retention_seconds:600},hardware:null,providers:[],uploaded:null,aiJob:null,aiQuality:null,aiResults:[],aiError:null,aiBusy:false,updateAI:(values)=>set(values),
  items: [], category: 'all', selected: null, configuration: null, assetError: null, assetLoading: false,
  setItems: (items) => set({ items }), setCategory: (category) => set({ category }),
  select: (item) => set((s)=>({ selected: item, configuration: item ? defaultConfiguration(item) : null, assetError: null,baseLayer:item&&['blazer','jacket'].includes(item.category)?s.baseLayer:null })),
  customize: (values) => set((s) => ({ configuration: s.configuration ? { ...s.configuration, ...values } : null })),
  reset: () => { const item = get().selected; if (item) set({ configuration: defaultConfiguration(item) }); },
  cycle: (delta) => {
    const { items, category, selected, select } = get();
    const available = items.filter((item) => category === 'all' || item.category === category);
    if (!available.length) return;
    const index = available.findIndex((item) => item.id === selected?.id);
    select(available[(index + delta + available.length) % available.length]);
  },
  setAssetStatus: (assetLoading, assetError = null) => set({ assetLoading, assetError }),
}));
