export type Category = 'shirt' | 't-shirt' | 'blazer' | 'jacket';
export interface Point { x: number; y: number }
export interface GarmentAnchors { left_shoulder: Point; right_shoulder: Point; left_hip: Point; right_hip: Point }
export interface ClothingItem {
  id: number; name: string; category: Category; asset_path: string; thumbnail_path: string; mask_path: string;
  colors: string[]; patterns: string[]; anchors: GarmentAnchors; default_scale: number;
  width_adjustment: number; height_adjustment: number; position_offset: Point; active: boolean;
}
export interface GarmentConfiguration { clothing_id: number; color: string; pattern: string; width: number; height: number; offset: Point }
export const COLORS: Record<string, string> = { White: '#f3f0e7', Black: '#292b30', Blue: '#427ed1', Red: '#c44648', Grey: '#92969a', Green: '#527864', 'Navy Blue': '#293d67', Beige: '#cdbb99' };
export const CATEGORY_LABELS: Record<Category, string> = { shirt: 'Shirts', 't-shirt': 'T-shirts', blazer: 'Blazers', jacket: 'Jackets' };
