import type {ClothingItem} from '@/types/clothing';
import type {OverlayAsset} from '@/types/assets';
import {defaultOverlayConfiguration} from '@/stores/overlays';
import type {LookSnapshot} from '@/types/snapshot';
export interface Recommendation {name:string;colors:string[];eyewear:string|null;accessories:string[];alternative:string|null;explanation:string;look:LookSnapshot['look']}
export function recommendOutfit(items:ClothingItem[],assets:OverlayAsset[],occasion:string,preferences:string,alternate=false):Recommendation {
  const formal=['Interview','Business meeting','Presentation','Wedding','Formal event','Office'].includes(occasion);let category=formal?'blazer':'t-shirt';if(preferences.toLowerCase().includes('jacket'))category='jacket';
  const ranked=[...items].filter((x)=>x.active).sort((a,b)=>Number(a.category!==category)-Number(b.category!==category)||a.id-b.id);const item=ranked[alternate&&ranked.length>1?1:0];if(!item)throw new Error('No active clothing is available.');
  const color=item.colors.find((c)=>preferences.toLowerCase().includes(c.toLowerCase()))??(formal?'Navy Blue':'Beige');const chosen=item.colors.includes(color)?color:item.colors[0];
  const glasses=assets.find((x)=>x.kind==='eyewear'&&x.category==='Eyeglasses'),accessory=assets.find((x)=>x.kind==='accessories'&&x.category===(formal?'Ties':'Necklaces'));
  return {name:item.name,colors:[chosen,formal?'White':'Blue'],eyewear:glasses?.name??null,accessories:accessory?[accessory.name]:[],alternative:ranked.find((x)=>x.id!==item.id)?.name??null,explanation:`For ${occasion}, the ${item.category} in ${chosen} and a restrained pattern coordinate with ${formal?'neutral eyewear and a navy tie':'simple accessories'}. Keep your preferred grooming and avoid stacking accessories. This advice uses visible styling and your preferences, not facial appearance.`,look:{clothing:{clothing_id:item.id,color:chosen,pattern:item.patterns.includes('Solid')?'Solid':item.patterns[0],width:1,height:1,offset:{x:0,y:0}},overlays:[...(glasses?[{...defaultOverlayConfiguration(glasses),color:'#292b30'}]:[]),...(accessory?[{...defaultOverlayConfiguration(accessory),color:formal?'#293d67':'#cdbb99'}]:[])]}};
}
