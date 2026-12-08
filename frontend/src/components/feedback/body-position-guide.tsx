'use client';
import { useMirror } from '@/stores/mirror';
import { bodyGuidance } from '@/utils/garment-transform';
import { Focus } from 'lucide-react';
export function BodyPositionGuide({ active }: { active: boolean }) {
  const guidance = useMirror((s) => bodyGuidance(s.result?.pose ?? [], active, (s.result?.person_count ?? 0) > 1));
  return guidance ? <div className="position-hint" role="status"><Focus size={16} />{guidance}</div> : null;
}
