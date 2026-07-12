// Shared rendering stage: renderer, scene, fixed cinematic camera, subtle
// bloom, deterministic starfield. Modules add/remove their own objects.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Deterministic PRNG so the starfield is identical every load.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARFIELD_VERT = /* glsl */ `
  attribute float size;
  attribute vec3 color;
  varying vec3 vColor;
  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * (800.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STARFIELD_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    float alpha = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, alpha * 0.85);
  }
`;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 5000);
  camera.position.set(4.6, 2.4, 8.2);
  camera.lookAt(0, 0.3, 0);

  // Drag-to-orbit, scroll-to-zoom, constrained so it can't be pointed
  // somewhere ugly. Auto-rotation disabled for a stable scientific scene.
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.autoRotate = false;
  controls.minPolarAngle = Math.PI * 0.15;
  controls.maxPolarAngle = Math.PI * 0.55;
  // Infinite zoom capabilities
  controls.minDistance = 0.01;
  controls.maxDistance = Infinity;
  controls.update();

  // Called by each module when it takes over the stage: sets the default
  // composition and the per-module drag/zoom range.
  function setCameraView(position, target, opts = {}) {
    camera.position.set(...position);
    controls.target.set(...target);
    controls.minPolarAngle = opts.minPolar ?? Math.PI * 0.15;
    controls.maxPolarAngle = opts.maxPolar ?? Math.PI * 0.55;
    controls.update();
  }

  // Starfield: points on a distant shell, deterministic, camera-locked.
  const rand = mulberry32(1337);
  const N = 1500;
  const positions = new Float32Array(N * 3);
  const sizes = new Float32Array(N);
  const colors = new Float32Array(N * 3);
  const RADIUS = 600;

  for (let i = 0; i < N; i++) {
    const z = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    positions[3 * i] = r * Math.cos(theta) * RADIUS;
    positions[3 * i + 1] = r * Math.sin(theta) * RADIUS;
    positions[3 * i + 2] = z * RADIUS;

    sizes[i] = 0.5 + Math.pow(rand(), 4) * 1.5;

    const tintVal = rand();
    let cr = 1.0, cg = 1.0, cb = 1.0;
    if (tintVal < 0.75) {
      // neutral white
    } else if (tintVal < 0.88) {
      cr = 1.0; cg = 0.92; cb = 0.8;
    } else {
      cr = 0.8; cg = 0.88; cb = 1.0;
    }
    colors[3 * i] = cr;
    colors[3 * i + 1] = cg;
    colors[3 * i + 2] = cb;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: STARFIELD_VERT,
    fragmentShader: STARFIELD_FRAG,
    transparent: true,
    depthWrite: false,
  });

  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'shared-starfield';
  scene.add(stars);

  scene.add(new THREE.AmbientLight(0x020205, 1.0));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.2, 1.0, 0.5);
  composer.addPass(bloom);
  
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, scene, camera, composer, bloom, stars, controls, setCameraView,
    render(dt) {
      controls.update(dt);
      stars.position.copy(camera.position);
      composer.render();
    },
  };
}

// Small helpers shared by module scenes -------------------------------------

// Soft radial glow sprite texture (drawn once on a canvas).
export function glowTexture(innerAlpha = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(255,255,255,${innerAlpha})`);
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Small text label rendered to a sprite (monospace, dim, uppercase).
export function labelSprite(text, color = '#6b7a90', px = 26) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.font = `${px}px Consolas, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text.toUpperCase(), 256, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.2, 0.4, 1);
  return sp;
}
