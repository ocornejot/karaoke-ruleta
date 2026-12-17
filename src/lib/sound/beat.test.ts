import { describe, expect, it } from 'vitest';
import { beatStep, type BeatState } from './beat';

const run = (s: BeatState, values: number[]) => values.reduce(beatStep, s);

describe('beatStep', () => {
  it('a steady sound does not pulse: the beat fades to ~0', () => {
    const s = run({ avg: 0.5, beat: 1 }, Array(60).fill(0.5));
    expect(s.beat).toBeLessThan(0.02);
  });

  it('a bass hit above the running average pulses strongly', () => {
    const s = beatStep({ avg: 0.4, beat: 0 }, 0.6);
    expect(s.beat).toBeGreaterThan(0.8);
  });

  it('after a hit the pulse decays smoothly instead of dropping to 0', () => {
    const hit = beatStep({ avg: 0.4, beat: 0 }, 0.6);
    const next = beatStep(hit, 0.3);
    expect(next.beat).toBeGreaterThan(0.5);
    expect(next.beat).toBeLessThan(hit.beat);
  });

  it('the beat stays between 0 and 1', () => {
    const s = beatStep({ avg: 0, beat: 0 }, 1);
    expect(s.beat).toBeLessThanOrEqual(1);
    expect(beatStep({ avg: 1, beat: 0 }, 0).beat).toBe(0);
  });
});
