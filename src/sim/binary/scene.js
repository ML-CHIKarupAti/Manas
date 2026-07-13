import * as THREE from 'three';

const STAR_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;
  uniform vec3 color;
  uniform float intensity;
  
  // simple noise for granulation
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i+vec2(0.0,0.0)), hash(i+vec2(1.0,0.0)), u.x),
               mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
  }
  
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    
    // linear limb darkening u=0.6
    float mu = max(dot(normal, viewDir), 0.0);
    float ld = 1.0 - 0.6 * (1.0 - mu);
    
    // granulation
    float n = noise(vUv * 50.0);
    float gran = 0.95 + 0.1 * n;
    
    // Base surface color
    vec3 finalColor = color * intensity * ld * gran;
    
    // Fake corona glow falloff
    float edge = pow(1.0 - mu, 4.0);
    finalColor += color * edge * 0.5 * intensity;
    
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

function getBlackbodyColor(T) {
  let r = 1, g = 1, b = 1;
  let t = T / 100.0;
  if (t <= 66) { r = 255; } else { r = t - 60; r = 329.698727446 * Math.pow(r, -0.1332047592); }
  if (t <= 66) { g = t; g = 99.4708025861 * Math.log(g) - 161.1195681661; }
  else { g = t - 60; g = 288.1221695283 * Math.pow(g, -0.0755148492); }
  if (t >= 66) { b = 255; } else if (t <= 19) { b = 0; }
  else { b = t - 10; b = 138.5177312231 * Math.log(b) - 305.0447927307; }
  
  return new THREE.Color(
    Math.min(255, Math.max(0, r))/255.0,
    Math.min(255, Math.max(0, g))/255.0,
    Math.min(255, Math.max(0, b))/255.0
  );
}

export function createBinaryScene(stage) {
  const group = new THREE.Group();
  
  const geo = new THREE.SphereGeometry(1, 64, 64);
  const mat1 = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: {
      color: { value: new THREE.Color() },
      intensity: { value: 1.0 }
    }
  });
  const mat2 = mat1.clone();
  
  const star1 = new THREE.Mesh(geo, mat1);
  const star2 = new THREE.Mesh(geo, mat2);
  group.add(star1, star2);
  
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -1,0,0, 1,0,0, 0,0,-1, 0,0,1
  ]), 3));
  const crossMat = new THREE.LineBasicMaterial({ color: 0xffffff, opacity: 0.15, transparent: true });
  const cross = new THREE.LineSegments(crossGeo, crossMat);
  group.add(cross);
  
  stage.scene.add(group);
  
  let currentInc = -1;
  let currentA = -1;
  
  return {
    dispose: () => {
      stage.scene.remove(group);
      geo.dispose();
      mat1.dispose();
      mat2.dispose();
      crossGeo.dispose();
      crossMat.dispose();
    },
    update: (phys, params) => {
      // Position stars
      star1.position.set(phys.s1[0], phys.s1[1], phys.s1[2]);
      star1.scale.setScalar(params.R1);
      mat1.uniforms.color.value.copy(getBlackbodyColor(params.T1));
      mat1.uniforms.intensity.value = Math.pow(params.T1 / 5772, 4);
      
      star2.position.set(phys.s2[0], phys.s2[1], phys.s2[2]);
      star2.scale.setScalar(params.R2);
      mat2.uniforms.color.value.copy(getBlackbodyColor(params.T2));
      mat2.uniforms.intensity.value = Math.pow(params.T2 / 5772, 4);
      
      // Update camera if geometry parameters change significantly
      if (currentInc !== params.inc || currentA !== params.a) {
        currentInc = params.inc;
        currentA = params.a;
        
        const incRad = params.inc * Math.PI / 180;
        // Observer is (sin i, cos i, 0)
        const ox = Math.sin(incRad);
        const oy = Math.cos(incRad);
        const oz = 0;
        
        const dist = params.a * 3.5;
        stage.setCameraView([ox * dist, oy * dist, oz * dist], [0, 0, 0], {
          minPolar: 0,
          maxPolar: Math.PI
        });
      }
    }
  };
}
