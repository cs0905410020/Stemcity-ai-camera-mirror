import {create} from 'zustand';
import type {LookSnapshot} from '@/types/snapshot';
import type {SavedLook,ComparisonMode} from '@/types/outfits';
import {persistLook,loadPersistentLooks,deletePersistentLook} from '@/services/outfit-storage';
interface OutfitState {
  looks:SavedLook[];selected:string[];mode:ComparisonMode;favoritesOnly:boolean;persistenceConsent:boolean;
  add:(snapshot:LookSnapshot,name?:string)=>SavedLook;rename:(id:string,name:string)=>Promise<void>;favorite:(id:string)=>Promise<void>;
  remove:(id:string,confirmed?:boolean)=>Promise<void>;clear:(confirmed?:boolean)=>Promise<void>;select:(index:number,id:string|null)=>void;swap:()=>void;
  save:(id:string)=>Promise<void>;load:()=>Promise<void>;setConsent:(value:boolean)=>void;setMode:(mode:ComparisonMode)=>void;
}
function urls(look:Omit<SavedLook,'url'|'originalUrl'>):SavedLook{return {...look,url:URL.createObjectURL(look.blob),originalUrl:look.originalBlob?URL.createObjectURL(look.originalBlob):null};}
function revoke(look:SavedLook){URL.revokeObjectURL(look.url);if(look.originalUrl)URL.revokeObjectURL(look.originalUrl);}
export const useOutfitStore=create<OutfitState>((set,get)=>({
  looks:[],selected:[],mode:'side',favoritesOnly:false,persistenceConsent:false,
  add:(snapshot,name)=>{
    const old=get().looks.find((x)=>x.id===snapshot.id);if(old)return old;
    if(get().looks.length>=20||get().looks.reduce((n,x)=>n+x.blob.size+(x.originalBlob?.size??0),0)+snapshot.blob.size+(snapshot.originalBlob?.size??0)>60_000_000)throw new Error('Session limit reached. Delete a look before capturing more (20 looks / 60 MB).');
    if(!snapshot.selection)throw new Error('Snapshot selection metadata is unavailable.');
    const look=urls({...snapshot,name:name?.trim().slice(0,120)||`Look ${get().looks.length+1}`,favorite:false,selection:snapshot.selection,persistent:false});
    set((s)=>({looks:[...s.looks,look],selected:[...s.selected.slice(-1),look.id]}));return look;
  },
  rename:async(id,name)=>{if(!name.trim())throw new Error('Enter a look name.');set((s)=>({looks:s.looks.map((x)=>x.id===id?{...x,name:name.trim().slice(0,120)}:x)}));const look=get().looks.find((x)=>x.id===id);if(look?.persistent)await persistLook(look);},
  favorite:async(id)=>{set((s)=>({looks:s.looks.map((x)=>x.id===id?{...x,favorite:!x.favorite}:x)}));const look=get().looks.find((x)=>x.id===id);if(look?.persistent)await persistLook(look);},
  remove:async(id,confirmed=false)=>{const look=get().looks.find((x)=>x.id===id);if(!look)return;if(look.persistent&&!confirmed)throw new Error('Confirm permanent deletion first.');if(look.persistent)await deletePersistentLook(id);revoke(look);set((s)=>({looks:s.looks.filter((x)=>x.id!==id),selected:s.selected.filter((x)=>x!==id)}));},
  clear:async(confirmed=false)=>{if(get().looks.some((x)=>x.persistent)&&!confirmed)throw new Error('Confirm clearing saved data first.');if(confirmed)await deletePersistentLook();get().looks.forEach(revoke);set({looks:[],selected:[]});},
  select:(index,id)=>set((s)=>{const selected=[...s.selected];if(id)selected[index]=id;else selected.splice(index,1);return {selected:[...new Set(selected.filter(Boolean))].slice(0,4)};}),
  swap:()=>set((s)=>({selected:[...s.selected].reverse()})),setMode:(mode)=>set({mode}),setConsent:(persistenceConsent)=>set({persistenceConsent}),
  save:async(id)=>{if(!get().persistenceConsent)throw new Error('Enable explicit local-storage consent before persisting images.');const look=get().looks.find((x)=>x.id===id);if(!look)throw new Error('Look not found.');await persistLook(look);set((s)=>({looks:s.looks.map((x)=>x.id===id?{...x,persistent:true}:x)}));},
  load:async()=>{if(!get().persistenceConsent)throw new Error('Consent is required to load local saved images.');const records=await loadPersistentLooks();for(const record of records){if(!get().looks.some((x)=>x.id===record.id)&&get().looks.length<20)set((s)=>({looks:[...s.looks,urls({...record,persistent:true})]}));}},
}));
