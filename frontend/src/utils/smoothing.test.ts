import { expect, it } from 'vitest';
import { LandmarkSmoother } from './smoothing';
import { result, torso } from './test-fixtures';
it('smooths jitter, invalidates loss immediately, and reacquires without ghosting', () => {
  const smoother=new LandmarkSmoother(); smoother.push(result(100));
  const moved=torso(); moved[11].x=.8;
  const next=smoother.push(result(166,moved));
  expect(next.pose[11].x).toBeGreaterThan(.7); expect(next.pose[11].x).toBeLessThan(.8);
  expect(smoother.push(result(200,[])).pose).toEqual([]);
  expect(smoother.push(result(260,moved)).pose[11].x).toBe(.8);
  smoother.reset(); expect(smoother.push(result(300,moved)).pose[11].x).toBe(.8);
});
it('does not blend identities or low-visibility landmarks', () => {
  const smoother=new LandmarkSmoother(); smoother.push(result(100));
  const points=torso(); points[11].x=.9; points[11].visibility=.1;
  expect(smoother.push(result(166,points)).pose[11]).toEqual(points[11]);
  points[11].visibility=.95;
  expect(smoother.push(result(200,points,2)).pose[11].x).toBe(.9);
});
