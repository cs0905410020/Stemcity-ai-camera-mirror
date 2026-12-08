import type { Point } from './clothing';
export type AssetKind = 'hairstyles' | 'grooming' | 'eyewear' | 'accessories';
export type OverlaySlot = 'hair' | 'beard' | 'moustache' | 'eyewear' | 'earrings' | 'necklace' | 'headwear' | 'hairband' | 'tie' | 'bowtie';
export interface OverlayAsset {
  id:number; kind:AssetKind; name:string; category:string; subcategory:string; asset_path:string; thumbnail_path:string;
  foreground_path:string; background_path:string; color_mask_path:string; colors:string[]; active:boolean; sort_order:number;
  anchor_config:{target:'hair'|'beard'|'moustache'|'eyewear'|'ears'|'head'|'neck'|'tie'|'bowtie';origin:Point;extent:Point;minimum_confidence:number};
  transform_config:{width:number;height:number;offset:Point;rotation:number;perspective:boolean};
  rendering_config:{slot:OverlaySlot;order:number;background_order:number;occlusion:'none'|'person-cutout';lens_path:string;max_yaw:number;max_pitch:number};
  variants:Record<string,unknown>[];
}
export interface OverlayConfiguration {
  kind:AssetKind;item_id:number;color:string;lens_color:string;lens_opacity:number;width:number;height:number;offset:Point;rotation:number;visible:boolean;
}
export interface SelectedOverlay { item:OverlayAsset;configuration:OverlayConfiguration }
export type MirrorMode='mirror'|'tryon'|'grooming'|'eyewear'|'compare'|'coach';
export const HAIR_COLORS:Record<string,string>={Black:'#17191c','Dark brown':'#35231b','Light brown':'#805535',Blonde:'#d4ad65',Grey:'#999a9b',Burgundy:'#68283d',Auburn:'#94482c'};
