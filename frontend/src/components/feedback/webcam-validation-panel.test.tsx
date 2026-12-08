// @vitest-environment jsdom
import React from 'react';
import {fireEvent,render,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {WebcamValidationPanel} from './webcam-validation-panel';
import type {useCamera} from '@/hooks/use-camera';
afterEach(()=>{cleanup();localStorage.clear();});
it('keeps hardware checks untested until an explicit reported result is entered and saved',()=>{
  const camera={active:false,error:'No camera found.',devices:[],pending:false,selectedDevice:'',start:vi.fn(),stop:vi.fn(),refreshDevices:vi.fn(),switchCamera:vi.fn()} as unknown as ReturnType<typeof useCamera>;
  const view=render(<WebcamValidationPanel camera={camera} sample={null} close={vi.fn()} fullscreen={vi.fn()}/>);
  expect(view.getByRole('status').textContent).toContain('No camera found');
  expect((view.getByLabelText('Real face/body tracking and alignment result') as HTMLSelectElement).value).toBe('not-run');
  fireEvent.change(view.getByLabelText('Real face/body tracking and alignment result'),{target:{value:'blocked'}});
  fireEvent.change(view.getByLabelText('Real face/body tracking and alignment notes'),{target:{value:'Browser has no exposed camera'}});
  fireEvent.click(view.getByRole('button',{name:'Save report locally'}));
  const saved=JSON.parse(localStorage.getItem('stemcity-webcam-validation')!);expect(saved.checks.tracking.status).toBe('blocked');expect(saved.samples).toEqual([]);
  fireEvent.click(view.getByRole('button',{name:'Clear report'}));expect(localStorage.getItem('stemcity-webcam-validation')).toBeNull();
  expect((view.getByLabelText('Real face/body tracking and alignment result') as HTMLSelectElement).value).toBe('not-run');
});
