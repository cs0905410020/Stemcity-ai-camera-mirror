'use client';
import {useEffect,useState} from 'react';
import {api} from '@/services/api';
import type {AssetKind,OverlayAsset} from '@/types/assets';
const catalogueCache=new Map<AssetKind,OverlayAsset[]>();
export async function ensureAssetCatalogue(kind:AssetKind,signal?:AbortSignal){const cached=catalogueCache.get(kind);if(cached)return cached;const data=await api<OverlayAsset[]>(`/${kind}?active=true`,{signal});catalogueCache.set(kind,data);return data;}
export function useAssetCatalogue(kind:AssetKind){
  const [items,setItems]=useState<OverlayAsset[]>(()=>catalogueCache.get(kind)??[]),[loading,setLoading]=useState(!catalogueCache.has(kind)),[error,setError]=useState<string|null>(null),[revision,setRevision]=useState(0);
  useEffect(()=>{
    const cached=catalogueCache.get(kind);if(cached&&!revision){setItems(cached);setLoading(false);return;}
    const controller=new AbortController();setLoading(true);setItems([]);
    api<OverlayAsset[]>(`/${kind}?active=true`,{signal:controller.signal}).then((data)=>{catalogueCache.set(kind,data);setItems(data);setError(null);}).catch(()=>{if(!controller.signal.aborted)setError('Catalogue unavailable. Run migrations and the Phase 5 asset seeder, then retry.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[kind,revision]);
  return{items,loading,error,retry:()=>setRevision((n)=>n+1)};
}
