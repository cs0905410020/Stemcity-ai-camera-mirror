'use client';
import {X,Trash2} from 'lucide-react';
import {useOverlayStore} from '@/stores/overlays';
import {useTryOnStore} from '@/stores/tryon';
import type {OverlaySlot} from '@/types/assets';
export function SelectedItemsToolbar(){
  const selected=useOverlayStore((s)=>s.selected),remove=useOverlayStore((s)=>s.remove),clothing=useTryOnStore((s)=>s.selected);
  if(!clothing&&!Object.keys(selected).length)return null;
  return <div className="selected-items" aria-label="Selected items">{clothing&&<button onClick={()=>useTryOnStore.getState().select(null)} title="Remove clothing">{clothing.name}<X size={12}/></button>}{Object.entries(selected).map(([slot,entry])=><button key={slot} title={`Remove ${slot}`} onClick={()=>remove(slot as OverlaySlot)}>{entry.item.name}{!entry.configuration.visible?' (hidden)':''}<X size={12}/></button>)}<button onClick={()=>{useOverlayStore.getState().clear();useTryOnStore.getState().select(null);}}><Trash2 size={13}/>Clear All</button></div>;
}
