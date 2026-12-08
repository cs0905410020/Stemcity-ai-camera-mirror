import type { ClothingItem, GarmentConfiguration } from '@/types/clothing';
import type { Landmark, TrackingResult } from '@/types/tracking';
export const garment: ClothingItem = { id: 1, name: 'Test shirt', category: 'shirt', asset_path: '/assets/clothing/shirt.png', thumbnail_path: '/assets/clothing/shirt-thumb.png', mask_path: '/assets/clothing/shirt-mask.png', colors: ['White','Black','Blue'], patterns: ['Solid','Stripes'], anchors: { right_shoulder: { x: .3, y: .2 }, left_shoulder: { x: .7, y: .2 }, right_hip: { x: .34, y: .87 }, left_hip: { x: .66, y: .87 } }, default_scale: 1, width_adjustment: 1, height_adjustment: 1, position_offset: { x: 0, y: 0 }, active: true };
export const configuration: GarmentConfiguration = { clothing_id: 1, color: 'White', pattern: 'Solid', width: 1, height: 1, offset: { x: 0, y: 0 } };
export function torso(): Landmark[] {
  const points = Array.from({length:33}, () => ({ x: .5, y: .4, z: 0, visibility: .95 }));
  points[11] = {x:.7,y:.2,z:0,visibility:.95}; points[12] = {x:.3,y:.2,z:0,visibility:.95};
  points[23] = {x:.65,y:.8,z:0,visibility:.95}; points[24] = {x:.35,y:.8,z:0,visibility:.95};
  return points;
}
export function result(timestamp = 100, pose = torso(), primary = 1): TrackingResult {
  return {type:'tracking',frame_id:timestamp,timestamp,processing_ms:30,pose,face:[],face_confidence:null,pose_confidence:.95,head_orientation:null,person_count:1,primary_id:primary,segmentation:null,models:{face:{state:'ready',detail:null},pose:{state:'ready',detail:null}}};
}
