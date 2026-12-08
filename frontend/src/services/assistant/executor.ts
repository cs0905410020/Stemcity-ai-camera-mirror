import {validateAction} from './intent';
import {ensureAssetCatalogue} from '@/hooks/use-asset-catalogue';
import {api} from '@/services/api';
import {applyLook} from '@/services/look-configuration';
import {recommendOutfit} from './recommendation';
import {useTryOnStore} from '@/stores/tryon';
import {useOverlayStore,defaultOverlayConfiguration} from '@/stores/overlays';
import {useOutfitStore} from '@/stores/outfits';
import {useAssistantStore} from '@/stores/assistant';
import {COLORS,type ClothingItem} from '@/types/clothing';
import {HAIR_COLORS,type AssetKind,type OverlaySlot,type MirrorMode} from '@/types/assets';
import type {CommandPorts,MirrorAction} from '@/types/assistant';
export const colorHex=(color:string)=>COLORS[Object.keys(COLORS).find((x)=>x.toLowerCase()===color.toLowerCase())??'']??HAIR_COLORS[Object.keys(HAIR_COLORS).find((x)=>x.toLowerCase()===color.toLowerCase())??'']??(color.toLowerCase()==='brown'?'#35231b':/^#[0-9a-f]{6}$/i.test(color)?color:'#292b30');
async function clothing(signal?:AbortSignal){const store=useTryOnStore.getState();if(store.items.length)return store.items;const items=await api<ClothingItem[]>('/clothing?active=true',{signal});store.setItems(items);return items;}
export async function recommendations(alternate=false,signal?:AbortSignal){const s=useAssistantStore.getState(),items=await clothing(signal),assets=(await Promise.all([ensureAssetCatalogue('eyewear',signal),ensureAssetCatalogue('accessories',signal)])).flat();const recommendation=recommendOutfit(items,assets,s.occasion,s.preferences,alternate);const selected=Object.values(useOverlayStore.getState().selected);recommendation.look.overlays=[...selected.filter((x)=>!['eyewear','accessories'].includes(x.item.kind)).map((x)=>x.configuration),...recommendation.look.overlays];return recommendation;}
export class MirrorCommandExecutor {
  private controller:AbortController|null=null;
  constructor(private ports:()=>CommandPorts){}
  cancel(){this.controller?.abort();}
  async execute(raw:MirrorAction):Promise<string>{
    const action=validateAction(raw);this.cancel();const controller=new AbortController();this.controller=controller;const signal=controller.signal,p=action.parameters;
    const check=()=>{if(signal.aborted)throw new Error('Action cancelled.');};
    const port=this.ports(),cloth=useTryOnStore.getState(),overlay=useOverlayStore.getState();
    switch(action.intent){
      case 'ai_tryon':if(!port.ai)throw new Error('AI try-on controls are unavailable.');return port.ai(action);
      case 'apply_clothing':{
        const available=(await clothing(signal)).filter((x)=>x.active&&(!p.category||x.category===p.category)&&(!p.color||x.colors.some((c)=>c.toLowerCase()===String(p.color).toLowerCase()))&&(!p.pattern||x.patterns.includes(String(p.pattern))));check();
        if(!available.length)throw new Error('No available garment matches that request.');const index=available.findIndex((x)=>x.id===cloth.selected?.id);
        if(p.direction&&available.length===1&&index===0)return 'Only one matching garment is available; I kept the current one.';
        const item=available[p.direction?(index+(p.direction==='previous'?-1:1)+available.length)%available.length:0];cloth.select(item);
        const color=p.color?item.colors.find((c)=>c.toLowerCase()===String(p.color).toLowerCase()):cloth.configuration?.color;
        cloth.customize({...(color&&item.colors.includes(color)?{color}:{}),...(p.pattern?{pattern:String(p.pattern)}:{})});return `Selected ${item.name}${p.color?` in ${p.color}`:''}.`;
      }
      case 'update_clothing_color':case 'update_clothing_pattern':{
        if(!cloth.selected)throw new Error('Select clothing first.');if(action.intent==='update_clothing_color'){const color=cloth.selected.colors.find((x)=>x.toLowerCase()===String(p.color).toLowerCase());if(!color)throw new Error('That color is unavailable for this garment.');cloth.customize({color});}else {if(!cloth.selected.patterns.includes(String(p.pattern)))throw new Error('That pattern is unavailable.');cloth.customize({pattern:String(p.pattern)});}return 'Updated the selected clothing.';
      }
      case 'apply_hairstyle':case 'apply_grooming':case 'apply_eyewear':case 'apply_accessory':{
        const kind:AssetKind=action.intent==='apply_hairstyle'?'hairstyles':action.intent==='apply_grooming'?'grooming':action.intent==='apply_eyewear'?'eyewear':'accessories';
        const all=(await ensureAssetCatalogue(kind,signal)).filter((x)=>x.active&&(!p.slot||x.rendering_config.slot===p.slot));check();
        const query=String(p.name??'').toLowerCase(),generic=['','hair','hairstyle','beard','moustache','glasses','accessory','accessories'];
        let available=all;if(query&&!generic.includes(query)){const words=query.split(' ').filter((x)=>!['the','this','one','different','another'].includes(x));available=all.filter((item)=>words.every((word)=>item.name.toLowerCase().includes(word)||item.category.toLowerCase().includes(word)));}
        if(!available.length)throw new Error('That style is not available in the catalogue.');
        const current=available.findIndex((x)=>overlay.selected[x.rendering_config.slot]?.item.id===x.id);
        if(p.direction&&available.length===1&&current===0)return 'Only one matching style is available; I kept it.';
        const item=available[p.direction?(current+(p.direction==='previous'?-1:1)+available.length)%available.length:0];const previousColor=overlay.selected[item.rendering_config.slot]?.configuration.color;overlay.select(item);
        overlay.customize(item.rendering_config.slot,{color:p.color?colorHex(String(p.color)):previousColor??defaultOverlayConfiguration(item).color});return `Selected ${item.name}.`;
      }
      case 'adjust_overlay':{
        const slot=String(p.slot);if(slot==='clothing'){if(p.darker&&cloth.selected&&cloth.configuration){const luminance=(name:string)=>{const rgb=colorHex(name).slice(1).match(/../g)!.map((v)=>parseInt(v,16));return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};const current=luminance(cloth.configuration.color),next=cloth.selected.colors.filter((c)=>luminance(c)<current).sort((a,b)=>luminance(b)-luminance(a))[0];if(!next)return 'The current garment already uses its darkest available color.';cloth.customize({color:next});return `Changed the garment to ${next}.`;}if(!cloth.configuration)throw new Error('Select clothing first.');if(p.color&&!cloth.selected?.colors.includes(String(p.color)))throw new Error('That color is unavailable for this garment.');if(p.reset)cloth.reset();else cloth.customize({...(p.width?{width:Math.max(.7,Math.min(1.4,cloth.configuration.width*Number(p.width)))}:{}),...(p.color?{color:String(p.color)}:{})});}
        else {const key=slot as OverlaySlot,current=overlay.selected[key];if(!current)throw new Error('Select that item first.');if(p.reset)overlay.reset(key);else {let color=p.color?colorHex(String(p.color)):current.configuration.color;if(p.darker)color='#'+color.slice(1).match(/../g)!.map((hex)=>Math.max(0,Math.round(parseInt(hex,16)*.75)).toString(16).padStart(2,'0')).join('');overlay.customize(key,{color,...(p.width?{width:Math.max(.5,Math.min(1.8,current.configuration.width*Number(p.width)))}:{})});}}return 'Updated the selected item’s adjustments.';
      }
      case 'remove_item':if(p.slot==='clothing')cloth.select(null);else if(p.slot==='accessories'){for(const [slot,entry]of Object.entries(overlay.selected))if(entry.item.kind==='accessories')overlay.remove(slot as OverlaySlot);}else overlay.remove(String(p.slot) as OverlaySlot);return 'Removed the selected item.';
      case 'clear_look':if(p.slot==='accessories'){for(const [slot,entry]of Object.entries(overlay.selected))if(entry.item.kind==='accessories')overlay.remove(slot as OverlaySlot);}else{cloth.select(null);overlay.clear();}return 'Cleared the current styling. Captured looks are unchanged.';
      case 'capture_look':case 'save_look':await port.capture();check();return 'Captured and saved this look in the current session.';
      case 'restore_look':{const store=useOutfitStore.getState(),ordered=store.selected.length?store.selected.map((id)=>store.looks.find((x)=>x.id===id)).filter((x)=>!!x):store.looks;const index=p.index?Number(p.index)-1:p.direction==='previous'?store.looks.length-2:0;const look=(p.direction?store.looks:ordered)[index];if(!look)throw new Error('That captured look is unavailable. Capture more looks first.');if(look.generation?.restorable===false)throw new Error('This uploaded AI garment has no restorable live catalogue configuration.');await applyLook(look.look,signal);check();port.navigate('mirror');return `Restored ${look.name}.`;}
      case 'compare_looks':{const store=useOutfitStore.getState();if(p.favorites){useOutfitStore.setState({favoritesOnly:true});port.navigate('compare');return 'Showing favorite captured looks.';}if(p.swap){store.swap();port.swapComparison();return 'Swapped comparison positions.';}if(p.mode==='slider'){if(!store.looks.some((x)=>x.originalBlob))throw new Error('Capture a look with an original frame first.');const look=store.looks.find((x)=>x.originalBlob)!;store.select(0,look.id);store.setMode('slider');}else{if(store.looks.length<2)throw new Error('Capture at least two looks first.');useOutfitStore.setState({selected:store.looks.slice(-2).map((x)=>x.id),mode:p.mode==='grid'?'grid':p.mode==='live'?'live':'side'});}port.navigate('compare');return 'Opened the captured-look comparison.';}
      case 'recommend_outfit':{if(String(p.question).includes('more formal')){const store=useOutfitStore.getState(),looks=store.selected.map((id)=>store.looks.find((look)=>look.id===id)).filter((look)=>!!look);if(looks.length<2)throw new Error('Select two captured looks to compare their styling.');const score=(category:string|undefined)=>category==='blazer'?3:category==='shirt'||category==='jacket'?2:1;const ranked=[...looks].sort((a,b)=>score(b.selection.clothing?.category)-score(a.selection.clothing?.category));return score(ranked[0].selection.clothing?.category)===score(ranked[1].selection.clothing?.category)?'Both selected looks use the same broad clothing formality level. Occasion and your preferences can decide.':`${ranked[0].name} uses a ${ranked[0].selection.clothing?.category}, which is conventionally more formal than the other selected garment category. This compares clothing metadata only.`;}const s=useAssistantStore.getState();if(p.occasion)s.update({occasion:String(p.occasion)});const recommendation=await recommendations(!!p.alternate,signal);check();s.update({open:true,recommendation});return `${recommendation.name}: ${recommendation.colors.join(' + ')}. ${recommendation.explanation} Use Apply Recommendation in the assistant panel.`;}
      case 'practice_control':case 'interview_control':case 'teleprompter_control':if(!port.practice)throw new Error('Presentation coach is unavailable.');return port.practice(action);
      case 'navigate':port.navigate(String(p.mode) as MirrorMode);return `Opened ${p.mode}.`;
      case 'toggle_camera':if(!await port.camera(!!p.enabled))throw new Error('The camera did not enter the requested state. Check permission or device availability.');return p.enabled?'Camera started.':'Camera stopped.';
      case 'toggle_fullscreen':if(!await port.fullscreen(!!p.enabled))throw new Error('Fullscreen was blocked. Use the fullscreen button or F11.');return p.enabled?'Entered fullscreen.':'Exited fullscreen.';
      case 'toggle_controls':port.controls(!!p.enabled);return p.enabled?'Controls shown.':'Controls hidden.';
      case 'assistant_control':await port.assistant(String(p.operation));return p.operation==='stop'?'Speech stopped.':`Assistant ${p.operation} completed.`;
      default:throw new Error('Unsupported command.');
    }
  }
}
