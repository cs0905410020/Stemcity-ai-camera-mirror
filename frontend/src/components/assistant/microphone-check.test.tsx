// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {MicrophoneCheck} from './microphone-check';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('reports actual microphone permission denial without attempting an upload',async()=>{vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockRejectedValue(new DOMException('Denied','NotAllowedError'))}});const fetcher=vi.spyOn(globalThis,'fetch');render(<MicrophoneCheck/>);fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(screen.getByText(/NotAllowedError/)).toBeTruthy());expect(fetcher).not.toHaveBeenCalled();fetcher.mockRestore();});
it('releases microphone tracks when closed',async()=>{const stop=vi.fn();vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockResolvedValue({getAudioTracks:()=>[{label:'Test fixture'}],getTracks:()=>[{stop}]})}});const {unmount}=render(<MicrophoneCheck/>);fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(screen.getByText(/Microphone opened/)).toBeTruthy());unmount();expect(stop).toHaveBeenCalledOnce();});
