import type {LookSnapshot} from './snapshot';
import type {ClothingItem} from './clothing';
import type {SelectedOverlay} from './assets';
export interface LookSelection {clothing:ClothingItem|null;overlays:SelectedOverlay[];baseClothing?:ClothingItem|null}
export interface SavedLook extends LookSnapshot {name:string;favorite:boolean;url:string;originalUrl:string|null;selection:LookSelection;persistent:boolean}
export type ComparisonMode='side'|'grid'|'slider'|'live';
