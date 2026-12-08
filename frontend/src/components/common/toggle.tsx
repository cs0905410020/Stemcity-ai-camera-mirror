export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <button className="toggle-row" role="switch" aria-checked={checked} onClick={onChange}><span>{label}</span><span className={`switch ${checked ? 'on' : ''}`}><i /></span></button>;
}
