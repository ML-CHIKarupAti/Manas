// Procedural Web Audio API sound engine
const AudioContext = window.AudioContext || window.webkitAudioContext;
let ctx;
let masterGain;

// Pulsar state
let pulsarOsc = null;
let pulsarNoise = null;
let pulsarGain = null;

// Black hole state
let bhRumble = null;
let bhNoise = null;
let bhGain = null;

export function initAudio() {
  if (ctx) return; // Already initialized
  try {
    ctx = new AudioContext();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(ctx.destination);
  } catch (e) {
    console.warn('Web Audio API not supported', e);
  }
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') {
    ctx.resume();
  }
}

export function pauseAudio() {
  if (pulsarGain) pulsarGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  if (bhGain) bhGain.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
}

// Generates continuous deep rumble based on mass
export function playBlackHole(state, running) {
  if (!ctx) return;
  
  if (!bhGain) {
    bhGain = ctx.createGain();
    bhGain.gain.value = 0;
    
    // Low frequency sub-bass
    bhRumble = ctx.createOscillator();
    bhRumble.type = 'sine';
    bhRumble.frequency.value = 40; // deep bass
    
    // Noise to give it texture
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    bhNoise = ctx.createBufferSource();
    bhNoise.buffer = buffer;
    bhNoise.loop = true;
    
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 150;
    
    bhNoise.connect(noiseFilter);
    noiseFilter.connect(bhGain);
    bhRumble.connect(bhGain);
    
    bhGain.connect(masterGain);
    bhRumble.start();
    bhNoise.start();
  }

  // Modulate frequency based on spin, and amplitude based on mass
  const targetFreq = 30 + (state.spin * 20);
  bhRumble.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.1);
  
  const targetGain = running ? 0.4 : 0;
  bhGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.5);
}

// Plays a pulse based on detected intensity
export function playPulsarPulse(intensity, running) {
  if (!ctx || !running) {
    if (pulsarGain) pulsarGain.gain.value = 0;
    return;
  }
  
  if (!pulsarGain) {
    pulsarGain = ctx.createGain();
    pulsarGain.gain.value = 0;
    pulsarGain.connect(masterGain);
  }
  
  // Directly map the intensity to the volume
  pulsarGain.gain.value = intensity * 0.8;
  
  // We need a continuous sound source that we just modulate the volume of
  if (!pulsarOsc) {
    // Generate pink noise for a static-like radio pulse
    const bufferSize = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    pulsarNoise = ctx.createBufferSource();
    pulsarNoise.buffer = buffer;
    pulsarNoise.loop = true;
    
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800; // radio static frequency
    filter.Q.value = 1.5;
    
    pulsarNoise.connect(filter);
    filter.connect(pulsarGain);
    pulsarNoise.start();
    
    // Add a subtle high-pitched sine for the "ping"
    pulsarOsc = ctx.createOscillator();
    pulsarOsc.type = 'sine';
    pulsarOsc.frequency.value = 1200;
    pulsarOsc.connect(pulsarGain);
    pulsarOsc.start();
  }
}

export function stopAllAudio() {
  if (bhGain) bhGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  if (pulsarGain) pulsarGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}
