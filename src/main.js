import { createStage } from './stage.js';
import { Terminal } from './terminal.js';
import { StripChart } from './chart.js';
import { createPulsarModule } from './sim/pulsar/index.js';
import { createBlackHoleModule } from './sim/blackhole/index.js';
import { createBinaryModule } from './sim/binary/index.js';
import { initAudio, resumeAudio, stopAllAudio } from './audio.js';
import { initGlassTracking } from './ui/glass.js';

const stage = createStage(document.getElementById('scene'));
const chart = new StripChart();
const terminal = new Terminal(
  document.getElementById('term-log'),
  document.getElementById('term-input')
);

const engine = {
  module: null,
  simTime: 0,
  running: false,
  run() {
    if (!this.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
    this.running = true;
    document.getElementById('btn-sim-run').classList.add('active');
    document.getElementById('btn-sim-pause').classList.remove('active');
    document.getElementById('tel-mod-status').innerHTML = '&#9679; RUNNING';
    initAudio();
    resumeAudio();
    terminal.print('Simulation running.', 't-ok');
  },
  pause() {
    if (!this.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
    this.running = false;
    document.getElementById('btn-sim-pause').classList.add('active');
    document.getElementById('btn-sim-run').classList.remove('active');
    document.getElementById('tel-mod-status').innerHTML = '&#9675; PAUSED';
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
    try {
      if (this.module) this.module.dispose();
      this.module = null;
      this.reset();
      this.module = factory({ stage, chart, terminal, engine: this });
      for (const [line, cls] of bootLines) terminal.print(line, cls);
      updateSlidersFromModule(this.module);
      
      // Update library UI active state
      document.querySelectorAll('.lib-item').forEach(item => item.classList.remove('active'));
      const activeId = this.module.name === 'PULSAR SIGNAL LAB' ? 'lib-pulsar' : 
                       this.module.name === 'BLACK HOLE LAB' ? 'lib-blackhole' : 'lib-binary';
      const activeEl = document.getElementById(activeId);
      if (activeEl) {
        document.querySelectorAll('.lib-item').forEach(item => item.innerHTML = item.innerHTML.replace('▸ ', ''));
        activeEl.classList.add('active');
        activeEl.innerHTML = '&#9656; ' + activeEl.innerHTML;
      }
    } catch (e) {
      terminal.print('Engine Error: ' + e.message, 't-err');
      console.error(e);
    }
  },
};

// Global Commands
terminal.register('help', () => terminal.print(terminal.helpText(), 't-dim'), 'list commands');
terminal.register('modules', () => {
  terminal.print(
    'PULSAR SIGNAL LAB ......... INSTALLED\n' +
    'BLACK HOLE LAB ............ INSTALLED\n' +
    'ECLIPSING BINARY OBSERVATORY. INSTALLED',
    't-dim'
  );
}, 'list simulation modules');

terminal.register('load pulsar', () => {
  engine.load(createPulsarModule, [
    ['PULSAR SIGNAL LAB — module loaded (preset: canonical)', 't-ok'],
    ['Type run to start. Presets: canonical | fast | silent', 't-dim'],
  ]);
}, 'load Pulsar Signal Lab');

terminal.register('load blackhole', () => {
  engine.load(createBlackHoleModule, [
    ['BLACK HOLE LAB — module loaded', 't-ok'],
    ['Type run to start the simulation.', 't-dim'],
  ]);
}, 'load Black Hole Lab');

terminal.register('load binary', () => {
  engine.load(createBinaryModule, [
    ['ECLIPSING BINARY OBSERVATORY — module loaded', 't-ok'],
    ['Type run to start. Presets: algol | twins | grazing | face-on', 't-dim'],
  ]);
}, 'load Eclipsing Binary Observatory');

terminal.register('run', () => engine.run(), 'start / resume simulation');
terminal.register('pause', () => engine.pause(), 'pause simulation');
terminal.register('reset', () => {
  if (!engine.module) { terminal.print('No module loaded. Try: load pulsar', 't-err'); return; }
  engine.reset();
  terminal.print('Simulation reset to t=0 (paused). Type run to start.', 't-ok');
}, 'reset simulation time');

// View state commands (from UI milestone)
terminal.register('view normal', () => {
  if (document.body.classList.contains('focus-mode')) {
    document.getElementById('btn-focus').click();
    terminal.print('Workspace state: NORMAL', 't-ok');
  }
}, 'exit focus mode');
terminal.register('view focus', () => {
  if (!document.body.classList.contains('focus-mode')) {
    document.getElementById('btn-focus').click();
    terminal.print('Workspace state: FOCUS CANVAS', 't-ok');
  }
}, 'enter focus mode');
terminal.register('fullscreen', () => {
  if (!document.fullscreenElement) document.getElementById('btn-fullscreen').click();
}, 'enter fullscreen');
terminal.register('exit fullscreen', () => {
  if (document.fullscreenElement) document.exitFullscreen();
}, 'exit fullscreen');

// Parameter set command
terminal.registerPattern(/^set\s+([a-z0-9_]+)\s+([0-9.-]+)$/i, (m) => {
  if (!engine.module) return terminal.print('No module loaded.', 't-err');
  const param = m[1];
  const val = parseFloat(m[2]);
  if (engine.module.params && param in engine.module.params) {
    const err = engine.module.setParam(param, val);
    if (err) {
      terminal.print(err, 't-err');
    } else {
      terminal.print(`Set ${param} = ${val}`, 't-ok');
      updateSlidersFromModule(engine.module);
    }
  } else {
    terminal.print(`Parameter not found: ${param}`, 't-err');
  }
}, ['set <param> <value>', 'set active module parameter']);

// Preset command
terminal.registerPattern(/^preset\s+([a-z0-9_-]+)$/i, (m) => {
  if (!engine.module) return terminal.print('No module loaded.', 't-err');
  const preset = m[1].toLowerCase();
  if (engine.module.presets && preset in engine.module.presets) {
    if (engine.module.loadPreset) engine.module.loadPreset(preset);
    else Object.assign(engine.module.params, engine.module.presets[preset]);
    terminal.print(`Preset ${preset} applied.`, 't-ok');
    updateSlidersFromModule(engine.module);
    document.querySelectorAll('.preset-group .glass-btn').forEach(b => {
      if (b.textContent.toLowerCase() === preset.replace('-','')) b.classList.add('active');
      else b.classList.remove('active');
    });
  } else {
    terminal.print(`Preset not found: ${preset}`, 't-err');
  }
}, ['preset <name>', 'load a preset']);

// --- UI Binding ---
function bindUI() {
  document.getElementById('btn-sim-run').onclick = () => engine.run();
  document.getElementById('btn-sim-pause').onclick = () => engine.pause();
  
  document.querySelectorAll('.preset-group .glass-btn').forEach(btn => {
    btn.onclick = () => {
      if (!engine.module) return;
      const p = btn.textContent.toLowerCase();
      const actualPreset = Object.keys(engine.module.presets || {}).find(k => k === p);
      if (actualPreset) {
        terminal.exec(`preset ${actualPreset}`);
      }
    };
  });
  
  document.getElementById('lib-blackhole').onclick = () => terminal.exec('load blackhole');
  document.getElementById('lib-pulsar').onclick = () => terminal.exec('load pulsar');
  document.getElementById('lib-binary').onclick = () => terminal.exec('load binary');
  
  const rows = document.querySelectorAll('.param-row');
  rows.forEach(row => {
    const param = row.getAttribute('data-param');
    const track = document.getElementById(`track-${param}`);
    const thumb = document.getElementById(`thumb-${param}`);
    if (!track || !thumb) return;
    
    let isDragging = false;
    
    function updateFromMouse(e) {
      if (!engine.module || !engine.module.params || !(param in engine.module.params)) return;
      const range = engine.module.ranges && engine.module.ranges[param] ? engine.module.ranges[param] : [0, 100];
      
      const rect = track.getBoundingClientRect();
      let pct = (e.clientX - rect.left) / rect.width;
      pct = Math.max(0, Math.min(1, pct));
      let val = range[0] + pct * (range[1] - range[0]);
      
      const err = engine.module.setParam(param, val);
      if (!err) {
        thumb.style.left = `${pct * 100}%`;
        document.getElementById(`val-${param}`).textContent = val.toFixed(1);
      }
    }
    
    track.onmousedown = (e) => { isDragging = true; updateFromMouse(e); };
    window.addEventListener('mousemove', (e) => { if (isDragging) updateFromMouse(e); });
    window.addEventListener('mouseup', () => { isDragging = false; });
  });
}
bindUI();
initGlassTracking();

function updateSlidersFromModule(module) {
  if (!module || !module.params) return;
  const rows = document.querySelectorAll('.param-row');
  rows.forEach(row => {
    const param = row.getAttribute('data-param');
    const thumb = document.getElementById(`thumb-${param}`);
    const valSpan = document.getElementById(`val-${param}`);
    if (!thumb || !valSpan || !(param in module.params)) return;
    
    const range = module.ranges && module.ranges[param] ? module.ranges[param] : [0, 100];
    const val = module.params[param];
    let pct = (val - range[0]) / (range[1] - range[0]);
    pct = Math.max(0, Math.min(1, pct));
    thumb.style.left = `${pct * 100}%`;
    valSpan.textContent = val.toFixed(1);
  });
}

function updateTelemetry(module) {
  if (!module || !module.getTelemetry) return;
  const tel = module.getTelemetry();
  for (const k in tel) {
    const el = document.getElementById(`tel-${k}`);
    if (el) el.textContent = tel[k];
  }
}

// --- boot ---------------------------------------------------------------------
terminal.print('MANAS UNIVERSAL SIMULATION ENGINE v1.1', 't-ok');
terminal.print('Type help to list commands. Type load binary to begin.', 't-dim');

// --- frame loop ----------------------------------------------------------------
function step(dt) {
  if (engine.running) engine.simTime += dt;
  if (engine.module) {
    engine.module.update(engine.simTime, engine.running, dt);
    updateTelemetry(engine.module);
  }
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

window.__sim = { engine, step, chart, stage };
