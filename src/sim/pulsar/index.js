// Pulsar Signal Lab module: wires pure physics to the scene, telemetry,
// chart, and its module-scoped terminal commands.

import {
  PRESETS, PARAM_LIMITS, sample, minSeparationDeg, isGeometrySilent, DEG,
} from './physics.js';
import { createPulsarScene } from './scene.js';
import { setTelemetry, setProvenance, setChartTitle } from '../../hud.js';
import { playPulsarPulse } from '../../audio.js';

const SCOPE = 'pulsar';

export function createPulsarModule({ stage, chart, terminal, engine }) {
  const state = { ...PRESETS.canonical };
  const scene = createPulsarScene(stage);

  function chartWindowFor(P) { return Math.max(0.9, Math.min(6, 3.2 * P)); }

  function applyState() {
    scene.applyParams(state);
    chart.timeWindow = chartWindowFor(state.P);
  }

  function describeGeometry() {
    const minSep = minSeparationDeg(state);
    if (isGeometrySilent(state)) {
      return `geometry SILENT — min beam–observer separation ${minSep.toFixed(1)}° > β=${state.beta.toFixed(1)}°`;
    }
    return `min beam–observer separation ${minSep.toFixed(1)}° ≤ β=${state.beta.toFixed(1)}° — pulses visible`;
  }

  function applyPreset(name) {
    Object.assign(state, PRESETS[name]);
    applyState();
    engine.reset();
    terminal.print(
      `Preset '${name}' — P=${state.P.toFixed(2)} s, α=${state.alpha}°, β=${state.beta}°, i=${state.inc}°`,
      't-ok',
    );
    terminal.print(describeGeometry(), 't-dim');
    if (!engine.running) terminal.print('Type run to start.', 't-dim');
  }

  function setParam(key, raw, label, unit) {
    const v = parseFloat(raw);
    const [lo, hi] = PARAM_LIMITS[key];
    if (!(v >= lo && v <= hi)) {
      terminal.print(`${label} must be between ${lo} and ${hi} ${unit}.`, 't-err');
      return;
    }
    state[key] = v;
    applyState();
    terminal.print(`${label} = ${v}${unit === 's' ? ' s' : '°'} — ${describeGeometry()}`, 't-ok');
  }

  // --- module-scoped commands ----------------------------------------------
  for (const p of ['canonical', 'fast', 'silent']) {
    terminal.register(`preset ${p}`, () => applyPreset(p), `apply ${p} preset`, SCOPE);
  }
  terminal.registerPattern(/^set (?:p|period) (\d+(?:\.\d+)?)$/,
    (m) => setParam('P', m[1], 'Period P', 's'),
    ['set period <s>', 'rotation period (0.05–10 s)'], SCOPE);
  terminal.registerPattern(/^set alpha (\d+(?:\.\d+)?)$/,
    (m) => setParam('alpha', m[1], 'Magnetic tilt α', '°'),
    ['set alpha <deg>', 'magnetic-axis tilt (0–90°)'], SCOPE);
  terminal.registerPattern(/^set beta (\d+(?:\.\d+)?)$/,
    (m) => setParam('beta', m[1], 'Beam half-width β', '°'),
    ['set beta <deg>', 'beam half-width (1–45°)'], SCOPE);
  terminal.registerPattern(/^set (?:inc|i|inclination) (\d+(?:\.\d+)?)$/,
    (m) => setParam('inc', m[1], 'Observer inclination i', '°'),
    ['set inc <deg>', 'observer inclination (0–90°)'], SCOPE);

  setProvenance(
    'COMPUTED: rotational phase, beam direction, observer alignment, pulse signal.\n' +
    'ILLUSTRATIVE: star surface, visible beams, glow, audio-free presentation.',
  );
  setChartTitle('SIGNAL — BEAM INTENSITY AT OBSERVER');

  applyState();

  let hudClock = 0;

  return {
    name: 'PULSAR SIGNAL LAB',
    scope: SCOPE,

    update(simTime, running, dt) {
      const s = sample(state, simTime);
      scene.update(s, running ? dt : 0);
      playPulsarPulse(s.intensity, running);
      if (running) chart.pushPoint(simTime, s.intensity, s.detected, state.P);

      hudClock += dt;
      if (hudClock >= 0.08) {
        hudClock = 0;
        setTelemetry([
          ['MODULE', 'PULSAR LAB'],
          ['STATUS', running ? 'RUNNING' : 'PAUSED'],
          ['ROTATION'],
          ['period', `${state.P.toFixed(3)} s`],
          ['frequency', `${(1 / state.P).toFixed(3)} Hz`],
          ['phase', `${(s.phase / DEG).toFixed(1)}°`],
          ['ALIGNMENT'],
          ['tilt α', `${state.alpha.toFixed(1)}°`],
          ['observer i', `${state.inc.toFixed(1)}°`],
          ['separation θ', `${(s.theta / DEG).toFixed(1)}°`],
          ['SIGNAL'],
          ['intensity', s.intensity.toFixed(3)],
          ['state', s.detected ? '● DETECTED' : '— quiet', s.detected ? 'detect' : 'quiet'],
        ]);
      }
    },

    dispose() {
      scene.dispose();
      terminal.clearScope(SCOPE);
      setProvenance('');
    },
  };
}
