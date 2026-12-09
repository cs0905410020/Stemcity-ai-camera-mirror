import type {SavedLook} from '@/types/outfits';
type StoredLook=Omit<SavedLook,'url'|'originalUrl'>;
const DATABASE='stemcity-mirror-looks';
function safeRecord(x:StoredLook){
  const image=(blob:Blob|undefined)=>blob instanceof Blob&&blob.type==='image/png'&&blob.size>0&&blob.size<=10_000_000;
  const asset=(value:unknown)=>typeof value==='string'&&/^\/assets\/[a-zA-Z0-9_./-]+$/.test(value)&&!value.includes('..');
  if(!x||typeof x.id!=='string'||x.id.length>100||typeof x.name!=='string'||x.name.length>120||!image(x.blob)||x.originalBlob&&!image(x.originalBlob)||!Number.isFinite(x.width)||!Number.isFinite(x.height)||x.width<1||x.height<1||x.width*x.height>4_000_000||!x.selection||!x.look||!Array.isArray(x.selection.overlays)||!Array.isArray(x.look.overlays)||x.selection.overlays.length>10||x.look.overlays.length>10)return false;
  if(x.selection.baseClothing&&![x.selection.baseClothing.asset_path,x.selection.baseClothing.thumbnail_path,x.selection.baseClothing.mask_path].every(asset))return false;
  if(x.selection.clothing&&![x.selection.clothing.asset_path,x.selection.clothing.thumbnail_path,x.selection.clothing.mask_path].every(asset))return false;
  return x.selection.overlays.every((entry)=>entry&&entry.item&&entry.configuration&&asset(entry.item.asset_path)&&asset(entry.item.thumbnail_path));
}
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const request=indexedDB.open(DATABASE,1);request.onupgradeneeded=()=>request.result.createObjectStore('looks',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
export async function persistLook(look:SavedLook){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('looks','readwrite');const {url:_,originalUrl:__,...record}=look;void _;void __;tx.objectStore('looks').put({...record,persistent:true});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
export async function loadPersistentLooks():Promise<StoredLook[]>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('looks','readonly'),request=tx.objectStore('looks').getAll();request.onsuccess=()=>{db.close();let bytes=0;resolve((request.result as StoredLook[]).filter((x)=>{if(!safeRecord(x))return false;bytes+=x.blob.size+(x.originalBlob?.size??0);return bytes<=60_000_000;}).slice(0,20));};request.onerror=()=>{db.close();reject(request.error);};});}
export async function deletePersistentLook(id?:string){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('looks','readwrite');if(id)tx.objectStore('looks').delete(id);else tx.objectStore('looks').clear();tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
