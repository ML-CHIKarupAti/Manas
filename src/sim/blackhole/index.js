import { PRESETS, sample } from './physics.js';
import { createBlackHoleScene } from './scene.js';
import { setTelemetry, setProvenance, setChartTitle } from '../../hud.js';
import { playBlackHole } from '../../audio.js';

const SCOPE = 'blackhole';

export function createBlackHoleModule({ stage, chart, terminal, engine }) {
  const state = { ...PRESETS.supermassive };
  const scene = createBlackHoleScene(stage);

  function applyPreset(name) {
    Object.assign(state, PRESETS[name]);
    engine.reset();
    terminal.print(`Preset '${name}' applied. Mass: ${state.mass} M☉`, 't-ok');
    if (!engine.running) terminal.print('Type run to start.', 't-dim');
  }

  function setParam(key, raw, label) {
    const v = parseFloat(raw);
    state[key] = v;
    terminal.print(`${label} = ${v}`, 't-ok');
  }

  // --- module-scoped commands ----------------------------------------------
  for (const p of ['supermassive', 'stellar']) {
    terminal.register(`preset ${p}`, () => applyPreset(p), `apply ${p} preset`, SCOPE);
  }
  terminal.registerPattern(/^set mass (\d+(?:\.\d+)?(?:e\d+)?)$/,
    (m) => setParam('mass', m[1], 'Mass (M☉)'),
    ['set mass <number>', 'set black hole mass'], SCOPE);
  terminal.registerPattern(/^set spin (\d+(?:\.\d+)?)$/,
    (m) => setParam('spin', m[1], 'Spin (a)'),
    ['set spin <number>', 'set black hole spin (0.0 to 1.0)'], SCOPE);

  setProvenance('COMPUTED: Doppler beaming and Accretion disk bands.\nILLUSTRATIVE: Black hole gravitational lensing proxy.');
  setChartTitle('GRAVITATIONAL WAVE STRAIN (Simulated)');

  let hudClock = 0;

  return {
    name: 'BLACK HOLE LAB',
    scope: SCOPE,

    update(simTime, running, dt) {
      const s = sample(state, simTime);
      // Pass dt * s.spin so that the disk rotation speed responds to live variable changes!
      scene.update(s, running ? dt * Math.max(0.1, s.spin * 2.0) : 0);
      playBlackHole(state, running);
      
      // Fake gravitational wave chart logic for visual effect
      if (running) {
        const strain = Math.sin(simTime * 2.0) * Math.exp(-simTime * 0.1) * 0.5 + 0.5;
        chart.push(simTime, strain, false);
      }

      hudClock += dt;
      if (hudClock >= 0.1) {
        hudClock = 0;
        setTelemetry([
          ['MODULE', 'BLACK HOLE LAB'],
          ['STATUS', running ? 'RUNNING' : 'PAUSED'],
          ['PROPERTIES'],
          ['Mass', `${state.mass.toExponential(2)} M☉`],
          ['Spin (a)', `${state.spin}`],
          ['Schwarzschild Radius', `${s.radius.toFixed(4)} AU`],
          ['SIMULATION'],
          ['Time', `${s.clock.toFixed(1)} s`]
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
