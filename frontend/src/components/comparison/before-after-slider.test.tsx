// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {BeforeAfterSlider} from './outfit-comparison';
import type {SavedLook} from '@/types/outfits';
afterEach(cleanup);
it('shows paired frames and exposes a keyboard-accessible divider',()=>{const onChange=vi.fn();render(<BeforeAfterSlider look={{url:'blob:custom',originalUrl:'blob:original'} as SavedLook} divider={.5} onChange={onChange}/>);expect(screen.getAllByRole('img')).toHaveLength(2);fireEvent.change(screen.getByRole('slider'),{target:{value:'.8'}});expect(onChange).toHaveBeenCalledWith(.8);});
it('labels missing original frames instead of displaying an unrelated before image',()=>{render(<BeforeAfterSlider look={{url:'blob:custom',originalUrl:null} as SavedLook} divider={.5} onChange={vi.fn()}/>);expect(screen.getByText(/no original frame/)).toBeTruthy();expect(screen.queryByRole('img')).toBeNull();});
