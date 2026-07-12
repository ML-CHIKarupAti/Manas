import * as THREE from 'three';
import { glowTexture } from '../../stage.js';

const DISK_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vPos;
uniform float uWarp;
void main() {
  vUv = uv;
  vPos = position; // Original unbent position for accurate Doppler and noise
  vec3 p = position;
  float r = length(p.xz);
  
  if (abs(uWarp) > 0.0) {
    // Only bend the far side (behind the black hole, z < 0)
    if (p.z < 0.0) {
      // Intense bending near the event horizon (r=1.5), fading out smoothly
      float bend = pow(smoothstep(7.0, 1.0, r), 2.5);
      p.y += bend * 3.5 * uWarp; 
      p.z += bend * 2.0;         
    }
    // Note: We no longer shoot p.y to 10000 here! We will discard in the frag shader instead 
    // to prevent continuous triangles from stretching across the screen.
  }
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const DISK_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vPos;
uniform float uTime;
uniform float uWarp;

// 2D noise for plasma clouds
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = hash2(i), b = hash2(i + vec2(1,0)), c = hash2(i + vec2(0,1)), d = hash2(i + vec2(1,1));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
  if (abs(uWarp) > 0.0 && vPos.z >= 0.0) {
    discard; // Hide the front half of the lensed arcs cleanly without stretching triangles
  }

  float r = length(vPos.xz);
  // Black hole event horizon is at r=1. ISCO is at r=1.5.
  // Sharp cutoff at ISCO, extremely soft cinematic fade out at outer edge
  float fade = smoothstep(1.45, 1.55, r) * pow(max(0.0, 1.0 - (r - 2.5) / 5.5), 1.5);
  
  // Rotating disk
  float angle = atan(vPos.z, vPos.x);
  float spin = angle - uTime * 2.0 / pow(r, 1.5); 
  
  // Smooth, majestic thermal noise instead of animated bands
  float n = noise2(vec2(r * 2.0, spin * 1.5));
  float cloud = smoothstep(0.2, 0.8, n);
  
  // Severe Doppler beaming (blindingly bright on approaching side, dim on receding)
  float doppler = pow(max(0.0, 1.0 + 0.8 * (vPos.x / r)), 2.5);
  
  // Thermal gradient: outer is deep red/orange, inner is yellow/white
  vec3 hotCore = vec3(1.0, 0.9, 0.7);
  vec3 coolEdge = vec3(0.8, 0.25, 0.05);
  float temp = smoothstep(6.0, 1.5, r); // hotter towards center
  vec3 baseColor = mix(coolEdge, hotCore, temp);
  
  vec3 col = baseColor * (0.3 + 0.7 * cloud) * doppler;
  
  // Blindingly hot inner photon ring / ISCO edge
  float innerRing = smoothstep(2.0, 1.5, r) * smoothstep(1.4, 1.5, r);
  col += vec3(1.0, 0.9, 0.8) * innerRing * doppler * 1.2;
  
  gl_FragColor = vec4(col, fade * min(doppler + 0.2, 1.0));
}
`;

export function createBlackHoleScene(stage) {
  let clock = 0;
  
  const group = new THREE.Group();
  stage.scene.add(group);
  stage.setCameraView([0, 3, 10], [0, 0, 0]);
  stage.stars.visible = true;

  // Event Horizon (pure black sphere)
  const bhGeo = new THREE.SphereGeometry(1.0, 64, 64);
  const bhMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const blackHole = new THREE.Mesh(bhGeo, bhMat);
  group.add(blackHole);
  
  // Photon Ring (glowing halo immediately around the black hole)
  const photonRing = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(0.9), color: 0xffaa55, transparent: true,
    opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  photonRing.scale.set(2.4, 2.4, 1);
  group.add(photonRing);
  
  // Accretion Disk (requires higher resolution for smooth vertex bending)
  const diskGeo = new THREE.PlaneGeometry(18, 18, 128, 128);
  diskGeo.rotateX(-Math.PI / 2);
  
  const createDiskMat = (warp) => new THREE.ShaderMaterial({
    vertexShader: DISK_VERT,
    fragmentShader: DISK_FRAG,
    uniforms: { 
      uTime: { value: 0 },
      uWarp: { value: warp }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  const diskMatFlat = createDiskMat(0.0);
  const diskFlat = new THREE.Mesh(diskGeo, diskMatFlat);
  
  const diskMatTop = createDiskMat(1.0);
  const diskTop = new THREE.Mesh(diskGeo, diskMatTop);
  
  const diskMatBot = createDiskMat(-1.0);
  const diskBot = new THREE.Mesh(diskGeo, diskMatBot);
  
  group.add(diskFlat);
  group.add(diskTop);
  group.add(diskBot);

  function update(s, dt) {
    clock += dt || 0;
    diskMatFlat.uniforms.uTime.value = clock;
    diskMatTop.uniforms.uTime.value = clock;
    diskMatBot.uniforms.uTime.value = clock;
  }

  function dispose() {
    stage.scene.remove(group);
    bhGeo.dispose();
    bhMat.dispose();
    diskGeo.dispose();
    diskMatFlat.dispose();
    diskMatTop.dispose();
    diskMatBot.dispose();
  }

  return { update, dispose };
}
