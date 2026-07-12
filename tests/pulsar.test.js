import { describe, it, expect } from 'vitest';
import {
  PRESETS, DEG, sample, phaseAt, minSeparationDeg, isGeometrySilent,
} from '../src/sim/pulsar/physics.js';

// Count rising edges of the detected flag over a duration. Pulses are
// centered at t = kP, so start the sweep mid-quiet at t = P/2 to avoid
// beginning inside a pulse window.
function countPulseWindows(state, duration) {
  const dt = state.P / 4000;
  const t0 = state.P / 2;
  let n = 0;
  let prev = false;
  for (let t = t0; t < t0 + duration; t += dt) {
    const s = sample(state, t);
    if (s.detected && !prev) n++;
    prev = s.detected;
  }
  return n;
}

function maxIntensityOverPeriod(state) {
  const dt = state.P / 4000;
  let max = 0;
  for (let t = 0; t <= state.P; t += dt) max = Math.max(max, sample(state, t).intensity);
  return max;
}

describe('pulsar physics', () => {
  it('canonical preset produces exactly one pulse window per rotation', () => {
    const s = PRESETS.canonical;
    expect(countPulseWindows(s, 5 * s.P - 1e-9)).toBe(5);
  });

  it('canonical second beam never seen (no interpulse)', () => {
    // beam 2 min separation |180 - 45 - 48| = 87 deg >> beta 12 deg
    const s = PRESETS.canonical;
    expect(Math.abs(180 - s.alpha - s.inc)).toBeGreaterThan(s.beta);
  });

  it('fast preset pulse rate scales with 1/P', () => {
    const can = PRESETS.canonical;
    const fast = PRESETS.fast;
    const dur = 3; // seconds
    const nCan = countPulseWindows(can, dur - 1e-9);
    const nFast = countPulseWindows(fast, dur - 1e-9);
    expect(nCan).toBe(3);
    expect(nFast).toBe(20); // 3 s / 0.15 s
  });

  it('silent preset never detects and stays dark', () => {
    const s = PRESETS.silent;
    expect(isGeometrySilent(s)).toBe(true);
    expect(minSeparationDeg(s)).toBeCloseTo(75, 6);
    expect(maxIntensityOverPeriod(s)).toBeLessThan(1e-10);
    expect(countPulseWindows(s, 3 * s.P)).toBe(0);
  });

  it('intensity peaks at phase 0 where separation is minimal', () => {
    const s = PRESETS.canonical;
    const atPeak = sample(s, 0);
    expect(atPeak.theta / DEG).toBeCloseTo(Math.abs(s.inc - s.alpha), 6); // 3 deg
    expect(atPeak.detected).toBe(true);
    expect(atPeak.intensity).toBeGreaterThan(sample(s, 0.02 * s.P).intensity);
    expect(atPeak.intensity).toBeGreaterThan(sample(s, 0.98 * s.P).intensity);
  });

  it('phase wraps and stays in [0, 2pi)', () => {
    expect(phaseAt(1, 0)).toBe(0);
    expect(phaseAt(1, 2.25)).toBeCloseTo(0.25 * 2 * Math.PI, 9);
    expect(phaseAt(0.15, 100)).toBeGreaterThanOrEqual(0);
    expect(phaseAt(0.15, 100)).toBeLessThan(2 * Math.PI);
  });
});
