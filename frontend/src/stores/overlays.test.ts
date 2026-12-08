import {afterEach,expect,it} from 'vitest';
import {useOverlayStore} from './overlays';
import {overlayFixture} from '@/utils/face-fixtures';
afterEach(()=>useOverlayStore.getState().clear());
it('supports independent simultaneous selections, visibility, color/reset and removal',()=>{
  const store=useOverlayStore.getState();for(const kind of ['hair','beard','moustache','eyewear','neck','head'] as const)store.select(overlayFixture(kind));
  expect(Object.keys(useOverlayStore.getState().selected)).toHaveLength(6);
  store.customize('hair',{color:'#ff0000',visible:false});expect(useOverlayStore.getState().selected.hair?.configuration.color).toBe('#ff0000');
  store.reset('hair');expect(useOverlayStore.getState().selected.hair?.configuration.visible).toBe(true);
  store.remove('beard');expect(useOverlayStore.getState().selected.beard).toBeUndefined();expect(useOverlayStore.getState().selected.moustache).toBeDefined();
  store.clear();expect(useOverlayStore.getState().selected).toEqual({});
});
