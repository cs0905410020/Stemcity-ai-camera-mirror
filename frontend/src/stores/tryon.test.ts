import { beforeEach, expect, it } from 'vitest';
import { useTryOnStore } from './tryon';
import { garment } from '@/utils/test-fixtures';
beforeEach(()=>{useTryOnStore.getState().setItems([garment,{...garment,id:2,category:'jacket'}]);useTryOnStore.getState().select(null);useTryOnStore.getState().setCategory('all');});
it('switches clothing, customizes and resets without modifying catalogue metadata',()=>{
  const store=useTryOnStore.getState();store.select(garment);store.customize({color:'Blue',pattern:'Stripes',width:1.2});
  expect(useTryOnStore.getState().configuration?.color).toBe('Blue');expect(garment.colors[0]).toBe('White');
  store.cycle(1);expect(useTryOnStore.getState().selected?.id).toBe(2);expect(useTryOnStore.getState().configuration?.width).toBe(1);
  store.customize({color:'Black'});store.reset();expect(useTryOnStore.getState().configuration?.color).toBe('White');
  store.select(null);expect(useTryOnStore.getState().configuration).toBeNull();
});
it('cycles within the selected category',()=>{
  const store=useTryOnStore.getState();store.setCategory('shirt');store.cycle(1);expect(useTryOnStore.getState().selected?.id).toBe(1);
});
