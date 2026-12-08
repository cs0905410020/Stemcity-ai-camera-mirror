import {expect,it,vi} from 'vitest';
vi.mock('./api',()=>({api:vi.fn()}));
import {api} from './api';
import {applyLook} from './look-configuration';
import {useTryOnStore} from '@/stores/tryon';
import {useOverlayStore} from '@/stores/overlays';
it('restores an original look atomically and cancels without changing selection',async()=>{await applyLook({clothing:null,overlays:[]});expect(useTryOnStore.getState().selected).toBeNull();expect(useOverlayStore.getState().selected).toEqual({});const controller=new AbortController();controller.abort();await expect(applyLook({clothing:null,overlays:[]},controller.signal)).rejects.toThrow('cancelled');});
it('does not modify current selection when an unavailable product fails validation',async()=>{vi.mocked(api).mockRejectedValue(new Error('Unavailable'));const before=useTryOnStore.getState();await expect(applyLook({clothing:{clothing_id:999,color:'Black',pattern:'Solid',width:1,height:1,offset:{x:0,y:0}},overlays:[]})).rejects.toThrow('Unavailable');expect(useTryOnStore.getState()).toBe(before);});
