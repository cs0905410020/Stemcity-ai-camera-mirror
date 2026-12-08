'use client';
import {HAIR_COLORS,type OverlaySlot} from '@/types/assets';
import {useOverlayStore} from '@/stores/overlays';
export function AssetCustomizationPanel({slot}:{slot:OverlaySlot}){
  const {selected,customize,reset,remove,loadStatus}=useOverlayStore(),entry=selected[slot];if(!entry)return null;
  const c=entry.configuration;
  return <section className="asset-customization" aria-label="Style customization"><h4 className="eyebrow">{entry.item.name}</h4><fieldset className="clothing-field"><legend>Color</legend><div className="color-palette">{Object.entries(HAIR_COLORS).map(([name,color])=><button key={name} aria-label={`${name} style color`} aria-pressed={c.color===color} onClick={()=>customize(slot,{color})}><span style={{background:color}}/></button>)}<label className="custom-color" title="Custom color"><span>+</span><input aria-label="Custom style color" type="color" value={c.color} onChange={(e)=>customize(slot,{color:e.target.value})}/></label></div></fieldset>
    {slot==='eyewear'&&<><label className="pattern-control">Lens color<input type="color" aria-label="Lens color" value={c.lens_color} onChange={(e)=>customize(slot,{lens_color:e.target.value})}/></label><label className="overlay-slider">Lens opacity <output>{Math.round(c.lens_opacity*100)}%</output><input aria-label="Lens opacity" type="range" min="0" max="1" step=".01" value={c.lens_opacity} onChange={(e)=>customize(slot,{lens_opacity:Number(e.target.value)})}/></label></>}
    <details className="garment-adjustments"><summary>Fine-tune style</summary>{[
      {label:'Style width',value:c.width,min:.5,max:1.8,change:(width:number)=>customize(slot,{width})},
      {label:'Style height',value:c.height,min:.5,max:1.8,change:(height:number)=>customize(slot,{height})},
      {label:'Style horizontal position',value:c.offset.x,min:-.5,max:.5,change:(x:number)=>customize(slot,{offset:{...c.offset,x}})},
      {label:'Style vertical position',value:c.offset.y,min:-.5,max:.5,change:(y:number)=>customize(slot,{offset:{...c.offset,y}})},
      {label:'Style rotation',value:c.rotation,min:-45,max:45,change:(rotation:number)=>customize(slot,{rotation})},
    ].map((control)=><label key={control.label}>{control.label}<output>{control.value.toFixed(2)}</output><input aria-label={control.label} type="range" min={control.min} max={control.max} step={control.label==='Style rotation'?1:.01} value={control.value} onChange={(e)=>control.change(Number(e.target.value))}/></label>)}</details>
    {loadStatus[slot]?.loading&&<p className="fine-print" role="status">Preparing style…</p>}{loadStatus[slot]?.error&&<p className="catalogue-error" role="alert">{loadStatus[slot]?.error}</p>}
    <div className="outfit-actions"><button onClick={()=>reset(slot)}>Reset</button><button onClick={()=>customize(slot,{visible:!c.visible})} aria-pressed={c.visible}>{c.visible?'Hide':'Show'}</button><button onClick={()=>remove(slot)}>Remove</button></div>
  </section>;
}
