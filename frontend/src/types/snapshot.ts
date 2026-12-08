import type {GarmentConfiguration} from './clothing';
import type {OverlayConfiguration} from './assets';
export interface LookSnapshot {
  id:string;created_at:string;blob:Blob;width:number;height:number;
  look:{clothing:GarmentConfiguration|null;overlays:OverlayConfiguration[];base_clothing?:GarmentConfiguration|null};
  originalBlob?:Blob;
  selection?:import('./outfits').LookSelection;
  generation?:{mode:'ai';model:string;provider:string;timestamp:string;restorable?:boolean};
  // No raw landmarks, biometric identity or remote persistence fields.
}
