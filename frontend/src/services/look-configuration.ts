import {api} from './api';
import {useTryOnStore} from '@/stores/tryon';
import {useOverlayStore} from '@/stores/overlays';
import type {LookSnapshot} from '@/types/snapshot';
import type {ClothingItem,GarmentConfiguration} from '@/types/clothing';
import type {OverlayAsset,OverlayConfiguration,OverlaySlot,SelectedOverlay} from '@/types/assets';
export function currentLook(){const s=useTryOnStore.getState(),base=s.selected&&['blazer','jacket'].includes(s.selected.category)?s.baseLayer:null;return {look:{clothing:s.configuration,overlays:Object.values(useOverlayStore.getState().selected).map((x)=>x.configuration),...(base?{base_clothing:base.configuration}:{})},selection:{clothing:s.selected,overlays:Object.values(useOverlayStore.getState().selected),...(base?{baseClothing:base.item}:{})}};}
export async function applyLook(look:LookSnapshot['look'],signal?:AbortSignal){
  const [clothing,overlays,base]=await Promise.all([
    look.clothing?api<{item:ClothingItem;configuration:GarmentConfiguration}>('/tryon/configure',{method:'POST',body:JSON.stringify(look.clothing),signal}):Promise.resolve(null),
    Promise.all(look.overlays.map((configuration)=>api<{item:OverlayAsset;configuration:OverlayConfiguration}>('/tryon/configure',{method:'POST',body:JSON.stringify(configuration),signal}))),
    look.base_clothing?api<{item:ClothingItem;configuration:GarmentConfiguration}>('/tryon/configure',{method:'POST',body:JSON.stringify(look.base_clothing),signal}):Promise.resolve(null),
  ]);
  if(signal?.aborted)throw new Error('Action cancelled.');
  const selected:Partial<Record<OverlaySlot,SelectedOverlay>>={};for(const entry of overlays)selected[entry.item.rendering_config.slot]={item:entry.item,configuration:entry.configuration};
  if(base&&(!['shirt','t-shirt'].includes(base.item.category)||!clothing||!['blazer','jacket'].includes(clothing.item.category)))throw new Error('This base/outer clothing combination is incompatible.');
  useTryOnStore.setState({selected:clothing?.item??null,configuration:clothing?.configuration??null,baseLayer:base?{item:base.item,configuration:base.configuration}:null,assetError:null});useOverlayStore.setState({selected});
}
