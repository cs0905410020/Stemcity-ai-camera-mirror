import {useTryOnStore} from '@/stores/tryon';
import {useOverlayStore} from '@/stores/overlays';
import type {SavedLook} from '@/types/outfits';
import type {GarmentRenderer} from './garment-renderer';
export interface RenderSource {
  clothing:()=>Pick<ReturnType<typeof useTryOnStore.getState>,'selected'|'configuration'|'assetLoading'|'assetError'>&{baseLayer?:ReturnType<typeof useTryOnStore.getState>['baseLayer']};
  subscribe:(listener:()=>void)=>()=>void;
  status:(loading:boolean,error?:string|null)=>void;
  overlays:()=>ReturnType<typeof useOverlayStore.getState>['selected'];
  subscribeOverlays:(listener:()=>void)=>()=>void;
  overlayStatus:(slot:import('@/types/assets').OverlaySlot,loading:boolean,error?:string|null)=>void;
  cache?:GarmentRenderer;
}
export const currentRenderSource:RenderSource={clothing:()=>useTryOnStore.getState(),subscribe:(fn)=>useTryOnStore.subscribe(fn),status:(loading,error)=>useTryOnStore.getState().setAssetStatus(loading,error),overlays:()=>useOverlayStore.getState().selected,subscribeOverlays:(fn)=>useOverlayStore.subscribe((n,p)=>{if(n.selected!==p.selected)fn();}),overlayStatus:(...args)=>useOverlayStore.getState().setLoadStatus(...args)};
export function savedRenderSource(look:SavedLook|null,cache:GarmentRenderer):RenderSource{
  let assetLoading=false,assetError:string|null=null;
  return {cache,clothing:()=>({selected:look?.selection.clothing??null,configuration:look?.look.clothing??null,baseLayer:look?.selection.baseClothing&&look.look.base_clothing?{item:look.selection.baseClothing,configuration:look.look.base_clothing}:null,assetLoading,assetError}),subscribe:()=>()=>{},status:(loading,error=null)=>{assetLoading=loading;assetError=error;},overlays:()=>Object.fromEntries((look?.selection.overlays??[]).map((entry)=>[entry.item.rendering_config.slot,entry])),subscribeOverlays:()=>()=>{},overlayStatus:()=>{}};
}
