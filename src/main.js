import { createStage } from './stage.js';
import { Terminal } from './terminal.js';
import { StripChart } from './chart.js';
import { setTelemetryIdle } from './hud.js';
import { createPulsarModule } from './sim/pulsar/index.js';
import { createBlackHoleModule } from './sim/blackhole/index.js';
import { initAudio, resumeAudio, stopAllAudio } from './audio.js';

const stage = createStage(document.getElementById('scene'));
const chart = new StripChart(document.getElementById('chart'));
const terminal = new Terminal(
  document.getElementById('term-log'),
  document.getElementById('term-input'),
);

// --- simulation engine: one clock, one active module ------------------------
const engine = {
  module: null,
  simTime: 0,
  running: false,
  run() {
    if (!this.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
    this.running = true;
    initAudio();
    resumeAudio();
    terminal.print('Simulation running.', 't-ok');
  },
  pause() {
    if (!this.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
    this.running = false;
    terminal.print('Simulation paused.', 't-ok');
  },
  reset() {
    this.simTime = 0;
    this.running = false;
    chart.clear();
    stopAllAudio();
    if (this.module && this.module.onReset) this.module.onReset();
  },
  load(factory, bootLines) {
    if (this.module) this.module.dispose();
    this.module = null;
    this.reset();
    this.module = factory({ stage, chart, terminal, engine: this });
    for (const [line, cls] of bootLines) terminal.print(line, cls);
  },
};

// --- global commands ---------------------------------------------------------
terminal.register('help', () => terminal.print(terminal.helpText(), 't-dim'), 'list commands');
terminal.register('modules', () => {
  terminal.print(
    'PULSAR SIGNAL LAB ......... INSTALLED\n' +
    'BLACK HOLE LAB ............ INSTALLED',
    't-dim',
  );
}, 'list simulation modules');

terminal.register('load pulsar', () => {
  engine.load(createPulsarModule, [
    ['PULSAR SIGNAL LAB — module loaded (preset: canonical)', 't-ok'],
    ['Rotating neutron star; two emission beams; fixed observer.', 't-dim'],
    ['Type run to start. Presets: canonical | fast | silent', 't-dim'],
  ]);
}, 'load Pulsar Signal Lab');

terminal.register('load blackhole', () => {
  engine.load(createBlackHoleModule, [
    ['BLACK HOLE LAB — module loaded', 't-ok'],
    ['Gravitational lensing near a supermassive black hole.', 't-dim'],
    ['Type run to start the simulation.', 't-dim'],
  ]);
}, 'load Black Hole Lab');

terminal.register('run', () => engine.run(), 'start / resume simulation');
terminal.register('pause', () => engine.pause(), 'pause simulation');
terminal.register('stop', () => engine.pause(), 'stop / pause simulation');
terminal.register('reset', () => {
  if (!engine.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
  engine.reset();
  terminal.print('Simulation reset to t=0 (paused). Type run to start.', 't-ok');
}, 'reset simulation time');

// --- boot ---------------------------------------------------------------------
terminal.print('MANAS UNIVERSAL SIMULATION ENGINE v1.0', 't-ok');
terminal.print('Type help to list commands. Type load pulsar to begin.', 't-dim');
setTelemetryIdle('No module loaded.<br/>Type <b>load pulsar</b> in the console.');
document.getElementById('term-input').focus();

// --- frame loop ----------------------------------------------------------------
function step(dt) {
  if (engine.running) engine.simTime += dt;
  if (engine.module) engine.module.update(engine.simTime, engine.running, dt);
  chart.draw(engine.simTime);
  stage.render(dt);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  step(dt);
}
requestAnimationFrame(frame);

// Debug/verification hook (harmless in production).
window.__sim = { engine, step, chart, stage };
