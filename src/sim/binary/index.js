import { computeBinaryPhysics } from './physics.js';
import { createBinaryScene } from './scene.js';

export function createBinaryModule({ stage, chart, terminal, engine }) {
  const scene = createBinaryScene(stage);
  
  const presets = {
    algol: { m1: 3.7, m2: 0.8, R1: 2.9, R2: 3.5, T1: 12000, T2: 4500, a: 14, inc: 82 },
    twins: { m1: 1.0, m2: 1.0, R1: 1.0, R2: 1.0, T1: 5800, T2: 5800, a: 8, inc: 88 },
    grazing: { m1: 1.0, m2: 1.0, R1: 1.0, R2: 1.0, T1: 5800, T2: 5800, a: 10, inc: 79 },
    'face-on': { m1: 1.0, m2: 1.0, R1: 1.0, R2: 1.0, T1: 5800, T2: 5800, a: 10, inc: 25 }
  };
  
  let params = { ...presets.algol };
  
  const ranges = {
    m1: [0.2, 10], m2: [0.2, 10], R1: [0.2, 5], R2: [0.2, 5],
    T1: [3000, 12000], T2: [3000, 12000], a: [4, 40], inc: [0, 90]
  };

  function validate(p) {
    if (p.a < 1.2 * (p.R1 + p.R2)) {
      return `Separation must exceed 1.2 × (R1 + R2) — contact binaries are not modeled.`;
    }
    return null;
  }

  // Update chart bounds since binary flux is [depth, 1.0]
  if (chart && chart.setYRange) {
    chart.setYRange(0.6, 1.05); // Will dynamically update in frame
  }
  
  return {
    name: 'ECLIPSING BINARY OBSERVATORY',
    params,
    ranges,
    presets,
    validate,
    setParam(k, v) {
      const old = params[k];
      params[k] = v;
      const err = validate(params);
      if (err) {
        params[k] = old; // Revert
        return err;
      }
      return null;
    },
    loadPreset(name) {
      if (presets[name]) {
        params = { ...presets[name] };
      }
    },
    update(simTime, running, dt) {
      const phys = computeBinaryPhysics(params, simTime);
      scene.update(phys, params);
      
      // Auto range chart Y based on maximum possible eclipse depth
      // Max possible depth happens when delta = 0 (perfect alignment)
      // We can just use a fixed floor based on current params
      const maxPossibleDepth = Math.pow(Math.min(params.R1, params.R2), 2) / Math.pow(Math.max(params.R1, params.R2), 2);
      const yMin = Math.max(0.0, 1 - 1.2 * maxPossibleDepth);
      if (chart && chart.setYRange) chart.setYRange(yMin, 1.03);
      
      if (chart && chart.pushPoint) {
        chart.pushPoint(simTime, phys.F, phys.eclipse_status !== 'NONE', phys.P);
      }
      
      this.lastTelemetry = {
        'PERIOD': phys.P.toFixed(2) + ' d',
        'ORBITAL V1': Math.round(phys.v1) + ' km/s',
        'ORBITAL V2': Math.round(phys.v2) + ' km/s',
        'MIN SEP (Δmin)': phys.delta_min.toFixed(2) + ' R☉',
        'CONTACT (R1+R2)': (params.R1 + params.R2).toFixed(2) + ' R☉',
        'ECLIPSE STATUS': phys.eclipse_status === 'NONE' ? 'NONE' : `● ${phys.eclipse_status}`,
        'NORM FLUX (F)': phys.F.toFixed(3),
        'L1 / L2 RATIO': (phys.L1 / phys.L2).toFixed(1)
      };
    },
    getTelemetry() {
      return this.lastTelemetry || {};
    },
    dispose() {
      scene.dispose();
    }
  };
}
