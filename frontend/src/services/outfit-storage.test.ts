import {afterEach,expect,it,vi} from 'vitest';
import {loadPersistentLooks} from './outfit-storage';
afterEach(()=>vi.unstubAllGlobals());
it('skips malformed persisted overlay records without breaking the gallery',async()=>{
  const png=new Blob(['bounded fixture'],{type:'image/png'});
  const good={id:'valid',name:'Valid look',blob:png,width:640,height:480,look:{clothing:null,overlays:[]},selection:{clothing:null,overlays:[]}};
  const records=[{...good,id:'corrupt',selection:{clothing:null,overlays:[null]}},good,{...good,id:'external',selection:{clothing:{asset_path:'https://evil.invalid/a.png'},overlays:[]}}];
  const close=vi.fn();
  vi.stubGlobal('indexedDB',{open(){const opening:{result:unknown;onsuccess?:()=>void}={result:{close,transaction:()=>({objectStore:()=>({getAll(){const request:{result:unknown;onsuccess?:()=>void}={result:records};queueMicrotask(()=>request.onsuccess?.());return request;}})})}};queueMicrotask(()=>opening.onsuccess?.());return opening;}});
  const loaded=await loadPersistentLooks();expect(loaded.map(x=>x.id)).toEqual(['valid']);expect(close).toHaveBeenCalledOnce();
});
