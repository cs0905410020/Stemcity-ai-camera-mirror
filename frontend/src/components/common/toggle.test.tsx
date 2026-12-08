// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Toggle } from './toggle';
it('exposes its accessible state and handles interaction', () => {
  const onChange = vi.fn();
  const view = render(<Toggle label="Face landmarks" checked onChange={onChange} />);
  const control = view.getByRole('switch', { name: 'Face landmarks' });
  expect(control.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(control); expect(onChange).toHaveBeenCalledOnce();
});
