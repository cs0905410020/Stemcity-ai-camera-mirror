'use client';
import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Scissors,Glasses} from 'lucide-react';
import {useAssetCatalogue} from '@/hooks/use-asset-catalogue';
import {useOverlayStore} from '@/stores/overlays';
import {api} from '@/services/api';
import {assetUrl} from '@/services/clothing';
import type {AssetKind,MirrorMode,OverlayAsset,OverlaySlot} from '@/types/assets';
import {AssetCustomizationPanel} from './asset-customization-panel';
export function AssetSelector({items,slot,onSelect}:{items:OverlayAsset[];slot:OverlaySlot;onSelect:(item:OverlayAsset)=>void}){
  const selected=useOverlayStore((s)=>s.selected[slot]);
  return <div className="garment-grid asset-grid" aria-label="Style items">{items.map((item)=><button className={`garment-tile ${selected?.item.id===item.id&&selected.item.kind===item.kind?'selected':''}`} aria-pressed={selected?.item.id===item.id&&selected.item.kind===item.kind} key={item.id} onClick={()=>onSelect(item)}><img src={assetUrl(item.thumbnail_path)} alt="" loading="lazy"/><span>{item.name}</span></button>)}</div>;
}
export function AssetCatalogue({mode}:{mode:Extract<MirrorMode,'grooming'|'eyewear'>}){
  const [tab,setTab]=useState(mode==='grooming'?'Hairstyle':'Eyeglasses'),[category,setCategory]=useState('All'),[search,setSearch]=useState('');
  const [accessorySlot,setAccessorySlot]=useState<OverlaySlot>('headwear');
  const kind:AssetKind=mode==='grooming'?(tab==='Beard'||tab==='Moustache'?'grooming':'hairstyles'):(tab==='Accessories'?'accessories':'eyewear');
  const {items,loading,error,retry}=useAssetCatalogue(kind);
  const slot:OverlaySlot=mode==='grooming'?(tab==='Beard'?'beard':tab==='Moustache'?'moustache':'hair'):(tab==='Accessories'?accessorySlot:'eyewear');
  const entry=useOverlayStore((s)=>s.selected[slot]),select=useOverlayStore((s)=>s.select);
  const [configurationError,setConfigurationError]=useState<string|null>(null);
  useEffect(()=>{
    if(!entry)return;
    const controller=new AbortController(),timer=setTimeout(()=>{api('/tryon/configure',{method:'POST',body:JSON.stringify(entry.configuration),signal:controller.signal}).then(()=>setConfigurationError(null)).catch(()=>{if(!controller.signal.aborted)setConfigurationError('Could not validate this style configuration.');});},300);
    return()=>{clearTimeout(timer);controller.abort();};
  },[entry]);
  const base=items.filter((item)=>mode==='grooming'?(kind==='grooming'?item.category===tab:true):(tab==='Accessories'||item.category===tab));
  const categories=[...new Set(base.map((item)=>item.category))];
  const filtered=base.filter((item)=>(category==='All'||item.category===category)&&`${item.name} ${item.category}`.toLowerCase().includes(search.toLowerCase()));
  const choose=(item:OverlayAsset)=>{select(item);if(item.kind==='accessories')setAccessorySlot(item.rendering_config.slot);};
  const cycle=(delta:number)=>{if(!filtered.length)return;const index=filtered.findIndex((item)=>item.id===entry?.item.id);choose(filtered[(index+delta+filtered.length)%filtered.length]);};
  return <section className="clothing-catalogue" aria-label={mode==='grooming'?'Grooming studio':'Eyewear studio'}><div className="card-heading">{mode==='grooming'?<Scissors size={19}/>:<Glasses size={19}/>}<h3>{mode==='grooming'?'Grooming studio':'Eyewear & accessories'}</h3><span className="status-pill">2D PREVIEW</span></div>
    <div className="category-tabs">{(mode==='grooming'?['Hairstyle','Beard','Moustache','Hair color']:['Eyeglasses','Sunglasses','Accessories']).map((name)=><button key={name} aria-pressed={tab===name} onClick={()=>{setTab(name);setCategory('All');setSearch('');}}>{name}</button>)}</div>
    {mode==='grooming'&&tab==='Hair color'?<p className="fine-print">Select a hairstyle, then customize its color below.</p>:<><label className="asset-search">Search styles<input aria-label="Search styles" value={search} onChange={(e)=>setSearch(e.target.value)} maxLength={100}/></label>{categories.length>1&&<label className="pattern-control">Browse category<select aria-label="Browse category" value={category} onChange={(e)=>setCategory(e.target.value)}><option>All</option>{categories.map((name)=><option key={name}>{name}</option>)}</select></label>}
      {loading?<p className="fine-print" role="status">Loading styles…</p>:<AssetSelector items={filtered} slot={slot} onSelect={choose}/>}
      <div className="outfit-actions"><button aria-label="Previous style" onClick={()=>cycle(-1)}><ChevronLeft size={18}/></button><button aria-label="Next style" onClick={()=>cycle(1)}><ChevronRight size={18}/></button></div></>}
    {error&&<p className="catalogue-error" role="alert">{error}<button onClick={retry}>Retry</button></p>}{configurationError&&<p className="catalogue-error" role="alert">{configurationError}</p>}
    <AssetCustomizationPanel slot={slot}/>
    {mode==='grooming'&&tab==='Beard'&&<p className="fine-print">Clean shave: unavailable. Removing existing hair needs a replacement model; no skin-colored cover is used.</p>}
    <p className="fine-print">Illustrated overlays do not replace existing hair. Ear accessories require reliable pose ear anchors. Large turns or missing anchors hide affected items.</p>
  </section>;
}
