import {create} from 'zustand';
import type {OverlayAsset,OverlayConfiguration,OverlaySlot,SelectedOverlay} from '@/types/assets';
export const defaultOverlayConfiguration=(item:OverlayAsset):OverlayConfiguration=>({kind:item.kind,item_id:item.id,color:item.colors[0]??'#35231b',lens_color:'#83a4bc',lens_opacity:item.category==='Sunglasses'?.7:.12,width:1,height:1,offset:{x:0,y:0},rotation:0,visible:true});
interface OverlayState {
  selected:Partial<Record<OverlaySlot,SelectedOverlay>>;
  loadStatus:Partial<Record<OverlaySlot,{loading:boolean;error:string|null}>>;
  setLoadStatus:(slot:OverlaySlot,loading:boolean,error?:string|null)=>void;
  select:(item:OverlayAsset)=>void;remove:(slot:OverlaySlot)=>void;clear:()=>void;
  customize:(slot:OverlaySlot,changes:Partial<OverlayConfiguration>)=>void;
  reset:(slot:OverlaySlot)=>void;
}
export const useOverlayStore=create<OverlayState>((set,get)=>({
  selected:{},loadStatus:{},setLoadStatus:(slot,loading,error=null)=>set((s)=>({loadStatus:{...s.loadStatus,[slot]:{loading,error}}})),select:(item)=>set((s)=>({selected:{...s.selected,[item.rendering_config.slot]:{item,configuration:defaultOverlayConfiguration(item)}}})),
  remove:(slot)=>set((s)=>{const selected={...s.selected};delete selected[slot];return {selected};}),clear:()=>set({selected:{}}),
  customize:(slot,changes)=>set((s)=>{const old=s.selected[slot];return old?{selected:{...s.selected,[slot]:{...old,configuration:{...old.configuration,...changes}}}}:{};}),
  reset:(slot)=>{const entry=get().selected[slot];if(entry)get().select(entry.item);},
}));
