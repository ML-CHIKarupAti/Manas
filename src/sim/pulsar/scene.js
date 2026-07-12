// Pulsar Signal Lab — visual layer. Everything here is driven by the pure
// physics sample; nothing animates on its own clock except shimmer noise.

import * as THREE from 'three';
import { glowTexture, labelSprite } from '../../stage.js';
import { observerDir } from './physics.js';

const BEAM_LEN = 9;

const NOISE_GLSL = /* glsl */ `
float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash3(i), n100 = hash3(i + vec3(1,0,0));
  float n010 = hash3(i + vec3(0,1,0)), n110 = hash3(i + vec3(1,1,0));
  float n001 = hash3(i + vec3(0,0,1)), n101 = hash3(i + vec3(1,0,1));
  float n011 = hash3(i + vec3(0,1,1)), n111 = hash3(i + vec3(1,1,1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
`;

const STAR_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vPos;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  vPos = position;
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAG = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vPos;
uniform float uTime;
${NOISE_GLSL}
void main() {
  vec3 vn = normalize(vNormal);
  vec3 vd = normalize(vViewDir);
  float fres = max(0.0, 1.0 - dot(vn, vd));
  
  // High frequency surface turbulence
  float n1 = noise3(vPos * 8.0 + vec3(0.0, 0.0, uTime * 0.5));
  float n2 = noise3(vPos * 16.0 - vec3(0.0, uTime * 0.2, 0.0));
  float turbulence = (n1 * 0.7 + n2 * 0.3);
  
  // Photorealistic intense thermal emission (Planck curve approx)
  vec3 core = vec3(0.9, 0.95, 1.0); // pure white/blue hot core
  vec3 rim = vec3(0.1, 0.4, 1.0);   // electric blue rim
  
  vec3 col = mix(core, rim, pow(fres, 3.0));
  col += vec3(0.1, 0.3, 0.8) * turbulence * pow(fres, 1.5);
  
  // Extreme edge glow representing plasma corona
  col += vec3(0.5, 0.8, 1.0) * pow(fres, 5.0) * 2.0;
  
  gl_FragColor = vec4(col, 1.0);
}
`;

const BEAM_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vHeight;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  vHeight = clamp(position.y / ${BEAM_LEN.toFixed(1)}, 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const BEAM_FRAG = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vHeight;
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;

float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 vn = normalize(vNormal);
  vec3 vd = normalize(vViewDir);
  
  // Extremely soft, volumetric fading edges for ethereal cinematic jets
  float fres = pow(1.0 - abs(dot(vn, vd)), 4.0);
  
  // Smooth longitudinal falloff
  float lenFade = smoothstep(0.0, 0.05, vHeight) * pow(1.0 - vHeight, 2.0);
  
  // Subtle structural noise (no rapid animated stripes)
  float noise = hash2(vec2(vHeight * 10.0, uTime * 0.1)) * 0.1 + 0.9;
  
  // Beams pulsate/swell gently based on observer intensity
  float pulseFactor = 0.5 + 0.5 * uIntensity;
  float alpha = fres * lenFade * noise * pulseFactor * 0.8;
  
  vec3 coreColor = mix(vec3(1.0), uColor, 0.2);
  vec3 col = mix(uColor, coreColor, fres);
  
  // Blinding central spine
  float spine = pow(abs(dot(vn, vd)), 12.0);
  col += vec3(1.0, 1.0, 1.0) * spine * lenFade * pulseFactor * 2.0;
  alpha += spine * lenFade * pulseFactor * 1.5;
  
  gl_FragColor = vec4(col, min(alpha, 1.0));
}
`;

export function createPulsarScene(stage) {
  stage.stars.visible = true;
  stage.setCameraView([4.6, 2.4, 8.2], [0, 0.3, 0]);

  const root = new THREE.Group();
  stage.scene.add(root);

  // --- Neutron star: turbulent plasma-shell shader, not a flat-shaded ball --
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 96, 72),
    new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: { uTime: { value: 0 } } }),
  );
  root.add(star);

  const starLight = new THREE.PointLight(0xaac4ff, 100, 80, 1.5);
  root.add(starLight);

  // Cinematic layered glow: intense core flare, restrained subtle outer halo
  const glowInner = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(0.9), color: 0xffffff, transparent: true,
    opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glowInner.scale.set(1.5, 1.5, 1);
  root.add(glowInner);

  const glowOuter = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(0.5), color: 0xc4d6eb, transparent: true,
    opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glowOuter.scale.set(4.0, 4.0, 1);
  root.add(glowOuter);

  // --- Spin axis (subtle guide) --------------------------------------------
  const axisMat = new THREE.LineBasicMaterial({ color: 0x39506e, transparent: true, opacity: 0.55 });
  const axis = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -2.6, 0), new THREE.Vector3(0, 2.6, 0)]),
    axisMat,
  );
  root.add(axis);

  // --- Emission beams: fresnel-driven soft glow, not solid geometric wedges -
  const beams = new THREE.Group();
  root.add(beams);

  function beamMaterial(color) {
    return new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uTime: { value: 0 },
        uIntensity: { value: 0 }
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
  }

  function beamCone(color) {
    const geo = new THREE.ConeGeometry(1, BEAM_LEN, 48, 1, true);
    geo.rotateX(Math.PI);
    geo.translate(0, BEAM_LEN / 2, 0);
    return new THREE.Mesh(geo, beamMaterial(color));
  }

  const beamMeshes = [];
  for (const flip of [1, -1]) {
    const holder = new THREE.Group();
    if (flip === -1) holder.rotation.x = Math.PI;
    const cone = beamCone(0xd6e4f0); // Stark, stark white-blue
    holder.add(cone);
    beams.add(holder);
    beamMeshes.push(cone);
  }

  // --- Observer sightline ---------------------------------------------------
  const obsGroup = new THREE.Group();
  root.add(obsGroup);

  const obsLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)]),
    new THREE.LineDashedMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.35, dashSize: 0.25, gapSize: 0.18 }),
  );
  obsGroup.add(obsLine);

  const reticle = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(1), color: 0x7fd4ff, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  reticle.scale.set(0.9, 0.9, 1);
  obsGroup.add(reticle);

  const obsLabel = labelSprite('observer', '#7fa3c4', 24);
  obsGroup.add(obsLabel);

  // Track alpha state to align magnetic axis in update
  let currentAlpha = 45;

  // --- parameter application -----------------------------------------------
  function applyParams(state) {
    currentAlpha = state.alpha;
    // Beam cone half-angle beta: radius at length L is L*tan(beta).
    const r = BEAM_LEN * Math.tan(state.beta * Math.PI / 180);
    for (const cone of beamMeshes) cone.scale.set(r, 1, r);
    // Observer direction marker.
    const o = observerDir(state.inc);
    const dir = new THREE.Vector3(o[0], o[1], o[2]);
    const start = dir.clone().multiplyScalar(1.3);
    const end = dir.clone().multiplyScalar(7.4);
    obsLine.geometry.setFromPoints([start, end]);
    obsLine.computeLineDistances();
    reticle.position.copy(end);
    obsLabel.position.copy(dir.clone().multiplyScalar(8.15));
  }

  // --- per-frame update, fully driven by the physics sample -----------------
  let clock = 0;
  function update(s, dt) {
    clock += dt || 0;
    
    // Direct mathematical world-space magnetic axis alignment via quaternion
    const a = currentAlpha * Math.PI / 180;
    const mx = Math.sin(a) * Math.cos(s.phase);
    const my = Math.cos(a);
    const mz = Math.sin(a) * Math.sin(s.phase);
    const magDir = new THREE.Vector3(mx, my, mz).normalize();
    beams.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), magDir);

    star.material.uniforms.uTime.value = clock;
    for (const cone of beamMeshes) {
      cone.material.uniforms.uTime.value = clock;
      cone.material.uniforms.uIntensity.value = s.intensity;
    }
    // Reticle answers the computed signal: brightness tracks intensity.
    reticle.material.opacity = 0.22 + 0.78 * s.intensity;
    reticle.material.color.setHex(s.detected ? 0xffd27f : 0x7fd4ff);
    const k = s.detected ? 1.4 : 0.9;
    reticle.scale.set(k * (0.7 + 0.9 * s.intensity), k * (0.7 + 0.9 * s.intensity), 1);
  }

  function dispose() {
    stage.scene.remove(root);
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
  }

  return { applyParams, update, dispose };
}
