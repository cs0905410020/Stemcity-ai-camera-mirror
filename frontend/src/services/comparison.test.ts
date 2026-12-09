// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import {exportComparison} from './comparison';
import type {SavedLook} from '@/types/outfits';
let draw:ReturnType<typeof vi.fn>,rect:ReturnType<typeof vi.fn>;
beforeEach(()=>{draw=vi.fn();rect=vi.fn();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:draw,fillRect:vi.fn(),save:vi.fn(),restore:vi.fn(),beginPath:vi.fn(),rect,clip:vi.fn()} as unknown as CanvasRenderingContext2D);vi.stubGlobal('Image',class{naturalWidth=640;naturalHeight=480;onload:()=>void=()=>{};set src(value:string){void value;queueMicrotask(()=>this.onload());}});});
const look=(id:string)=>({id,name:id,width:640,height:480,url:`blob:${id}`,originalUrl:`blob:original-${id}`} as SavedLook);
it('exports two looks in consistent cells',async()=>{const canvas=await exportComparison([look('a'),look('b')],'side');expect([canvas.width,canvas.height]).toEqual([1280,480]);expect(draw).toHaveBeenCalledTimes(2);});
it('exports four looks in a 2 by 2 grid',async()=>{const canvas=await exportComparison(['a','b','c','d'].map(look),'grid');expect([canvas.width,canvas.height]).toEqual([1280,960]);expect(draw).toHaveBeenCalledTimes(4);});
it('exports the same capture’s original and customized images with the selected divider',async()=>{const canvas=await exportComparison([look('a')],'slider',.25);expect([canvas.width,canvas.height]).toEqual([640,480]);expect(rect).toHaveBeenCalledWith(160,0,480,480);expect(draw).toHaveBeenCalledTimes(2);});
it('rejects incomplete and unpaired comparisons',async()=>{await expect(exportComparison([look('a')],'side')).rejects.toThrow('at least two');await expect(exportComparison([{...look('a'),originalUrl:null}],'slider')).rejects.toThrow('same-frame');});
it('preserves portrait image framing in a landscape slider export',async()=>{vi.stubGlobal('Image',class{naturalWidth=300;naturalHeight=600;onload:()=>void=()=>{};set src(value:string){void value;queueMicrotask(()=>this.onload());}});await exportComparison([look('a')],'slider');expect(draw.mock.calls[0].slice(1)).toEqual([200,0,240,480]);expect(draw.mock.calls[1].slice(1)).toEqual([200,0,240,480]);});
