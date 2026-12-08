'use client';

import {useOutfitStore} from '@/stores/outfits';

import {applyLook} from '@/services/look-configuration';

import type {SavedLook} from '@/types/outfits';

export function OutfitCard({look,onError}:{look:SavedLook;onError:(message:string)=>void}){

  const store=useOutfitStore();const run=(action:()=>Promise<unknown>)=>void action().catch((e:Error)=>onError(e.message));

  return <article className="outfit-card"><img src={look.url} alt={look.generation?`AI visualization: ${look.name}`:look.name}/>{look.generation&&<span className="ai-generation-label">AI visualization · {look.generation.model}</span>}<input aria-label={`Rename ${look.name}`} defaultValue={look.name} maxLength={120} onBlur={(e)=>run(()=>store.rename(look.id,e.target.value))}/><div><button aria-pressed={look.favorite} onClick={()=>run(()=>store.favorite(look.id))}>{look.favorite?'★':'☆'}</button><button disabled={look.generation?.restorable===false} title={look.generation?.restorable===false?"Uploaded AI garments have no restorable live catalogue item":undefined} onClick={()=>run(()=>applyLook(look.look))}>Apply Look</button><button onClick={()=>store.select(store.selected.length<4?store.selected.length:0,look.id)}>Compare</button></div><div><a href={look.url} download={`${look.name}.png`}>Download</a><button onClick={()=>run(()=>store.save(look.id))}>{look.persistent?'Saved locally':'Persist locally'}</button><button onClick={()=>{if(!look.persistent||confirm('Permanently delete this saved look from this browser?'))run(()=>store.remove(look.id,true));}}>Delete</button></div></article>;

}

export function OutfitGallery({onError}:{onError:(message:string)=>void}){const {looks,favoritesOnly}=useOutfitStore();return <div className="outfit-gallery" aria-label="Captured looks">{looks.filter((look)=>!favoritesOnly||look.favorite).map((look)=><OutfitCard key={look.id} look={look} onError={onError}/>)}</div>;}

export function FavoriteLooks({onError}:{onError:(message:string)=>void}){return <OutfitGallery onError={onError}/>;}
