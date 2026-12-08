import {beforeEach,describe,expect,it,vi} from 'vitest';
import {useOutfitStore} from './outfits';
import type {LookSnapshot} from '@/types/snapshot';
const snapshot=(id:string):LookSnapshot=>({id,blob:new Blob(['look'],{type:'image/png'}),originalBlob:new Blob(['original'],{type:'image/png'}),width:640,height:480,created_at:new Date().toISOString(),look:{clothing:null,overlays:[]},selection:{clothing:null,overlays:[]}});
beforeEach(()=>{vi.stubGlobal('URL',{createObjectURL:vi.fn(()=>`blob:${Math.random()}`),revokeObjectURL:vi.fn()});useOutfitStore.setState({looks:[],selected:[],persistenceConsent:false});});
describe('session snapshots',()=>{
  it('captures complete configurations and paired original, renames and favorites',async()=>{const s=useOutfitStore.getState();s.add(snapshot('a'));await s.rename('a','Interview');await s.favorite('a');expect(useOutfitStore.getState().looks[0]).toMatchObject({name:'Interview',favorite:true,persistent:false,look:{overlays:[]}});expect(useOutfitStore.getState().looks[0].originalUrl).toBeTruthy();});
  it('selects four distinct looks, swaps and removes',async()=>{const s=useOutfitStore.getState();for(const id of ['a','b','c','d'])s.add(snapshot(id));for(const [i,id]of ['a','b','c','d'].entries())s.select(i,id);expect(useOutfitStore.getState().selected).toHaveLength(4);s.swap();expect(useOutfitStore.getState().selected[0]).toBe('d');await s.remove('d');expect(useOutfitStore.getState().selected).not.toContain('d');expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);});
  it('requires explicit consent for image persistence',async()=>{const s=useOutfitStore.getState();s.add(snapshot('a'));await expect(s.save('a')).rejects.toThrow('consent');await s.clear();expect(useOutfitStore.getState().looks).toHaveLength(0);});
  it('requires confirmation for saved deletion',async()=>{const s=useOutfitStore.getState();const look=s.add(snapshot('a'));useOutfitStore.setState({looks:[{...look,persistent:true}]});await expect(s.remove('a')).rejects.toThrow('Confirm');});
});
