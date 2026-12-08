'use client';
import { useTryOnStore } from '@/stores/tryon';
import { COLORS } from '@/types/clothing';
export function ColorPicker() {
  const { selected, configuration, customize } = useTryOnStore();
  if (!selected || !configuration) return null;
  return <fieldset className="clothing-field"><legend>Color <span>{configuration.color}</span></legend><div className="color-palette">{selected.colors.map((color) => <button key={color} title={color} aria-label={color} aria-pressed={configuration.color === color} onClick={() => customize({ color })}><span style={{ background: COLORS[color] }} /></button>)}</div></fieldset>;
}
export function PatternSelector() {
  const { selected, configuration, customize } = useTryOnStore();
  if (!selected || !configuration) return null;
  return <label className="pattern-control">Pattern<select value={configuration.pattern} onChange={(e) => customize({ pattern: e.target.value })}>{selected.patterns.map((pattern) => <option key={pattern}>{pattern}</option>)}</select></label>;
}
export function GarmentAdjustmentControls() {
  const { configuration: c, customize, reset } = useTryOnStore();
  if (!c) return null;
  return <details className="garment-adjustments"><summary>Fine-tune alignment</summary>{[
    { label: 'Width', value: c.width, min: .7, max: 1.4, update: (value: number) => customize({ width: value }) },
    { label: 'Height', value: c.height, min: .7, max: 1.4, update: (value: number) => customize({ height: value }) },
    { label: 'Horizontal position', value: c.offset.x, min: -.5, max: .5, update: (value: number) => customize({ offset: { ...c.offset, x: value } }) },
    { label: 'Vertical position', value: c.offset.y, min: -.5, max: .5, update: (value: number) => customize({ offset: { ...c.offset, y: value } }) },
  ].map((control) => <label key={control.label}>{control.label}<output>{Math.round(control.value * 100)}%</output><input type="range" min={control.min} max={control.max} step=".01" value={control.value} onChange={(e) => control.update(Number(e.target.value))} /></label>)}<button className="secondary-button" onClick={reset}>Reset adjustments</button></details>;
}
