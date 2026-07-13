# MANAS — BUILD SPECIFICATION v1.1

This document is the single source of truth for building Manas. It is written to be
executed milestone-by-milestone by any capable AI coding assistant. Follow it exactly.
Where this spec and a builder's instinct disagree, THIS SPEC WINS.

v1.1 changes: Solar Event Lab and Binary Inspiral are REMOVED. Module 3 (required) is
the ECLIPSING BINARY OBSERVATORY; Module 4 (optional stretch) is the EXOPLANET TRANSIT
LAB. New §10 (dependency order & risks). Milestones renumbered.

---

## 1. WHAT MANAS IS

A desktop cosmic-simulation console for the Simathon hackathon. One window, one page:
a full-bleed 3D canvas, a restricted command terminal, an instrument panel with live
editable physics values, and a signal chart. It loads exactly FOUR pre-authored,
physically-computed simulations:

1. BLACK HOLE LAB (required)
2. PULSAR SIGNAL LAB (required)
3. ECLIPSING BINARY OBSERVATORY (required)
4. EXOPLANET TRANSIT LAB (optional stretch)

It is a *platform*, which is its edge — other entries are single simulations; Manas is
the environment that holds several. Note the through-line the judges should feel:
every module is "geometry decides the signal" — pulsar beams sweeping an observer,
eclipses hiding a star, transits dimming one; the chart is always a real computed
observable.

### The four non-negotiables (priority order)
1. **Simulations must look like real simulations** — research-visualization grade,
   cinematic, volumetric. NOT "3D web art". Section 3 defines this precisely.
2. **Physics must be genuinely computed** — every number on screen traceable to an
   equation. No fake telemetry, no hand-animated motion.
3. **Integration** — terminal commands and instrument panel both drive the SAME state;
   panel shows live computed values AND editable parameters that alter the running sim.
4. **The UI itself must look deliberately designed** — Section 8's design system is
   mandatory; a static mockup is approved before engine work (M0).

---

## 2. STACK (decided — do not relitigate)

- **Vite + TypeScript + WebGL2.** three.js is permitted ONLY as a thin GL wrapper
  (context, fullscreen quad, render targets, texture loading). It is FORBIDDEN to build
  hero visuals from three.js meshes/sprites/pointclouds (see §3).
- **Physics: pure TypeScript modules** with zero rendering imports, covered by vitest.
- **Desktop shell: Tauri 2** (Electron acceptable fallback) added at M6. Develop as a
  web app for fast iteration; ship BOTH a Windows .exe and a deployed URL.
- Rationale (evidence): of the reference repos the owner selected as the quality bar —
  wesker_blackhole_sim (Unreal/HLSL), Event-Horizon (Taichi, ACES+bloom),
  Blackhole_coalescence (React+Three.js+GLSL), say-hello-to-a-black-hole (Three.js+GLSL),
  paarthrane19/Gargantua (Three.js+WebGL+GLSL) — half are browser-stack. The shared
  ingredient is per-pixel GPU shading + HDR post, not the platform.

---

## 3. THE RENDERING DOCTRINE (this section guarantees the look)

### 3.1 Laws
1. Each simulation's hero visual is **ONE fullscreen fragment shader** that raymarches /
   raytraces through the physics per pixel. Meshes may only be used for trivial overlay
   guides (orbit path line, axis hint, barycenter cross) — never for a star, black hole,
   disk, beam, or planet.
2. **HDR pipeline, mandatory order:** render to RGBA16F → threshold ≥1.0 → 5-level
   mip bloom (downsample+blur, additive upsample) → ACES tonemap → subtle animated
   grain (±1.5/255) + vignette (~12% corners). Emissive values in the shader should
   reach 10–100+, not 1.0.
3. **Physics-derived color only.** Temperature → blackbody RGB. Velocity → Doppler
   factor g modulating brightness (∝ g³⁻⁴) and temperature (T_obs = g·T) where
   relativistic speeds occur (black hole disk only). No hand-picked colors on any
   physical object.
4. **Darkness is the canvas.** ≥80% of the frame under 5% luminance. Brightness is
   scarce and earned; hot spots blow to white THROUGH bloom, never painted white.
5. **Camera:** interactive orbit (drag) + zoom (wheel), clamped ranges per sim; slow
   idle auto-drift (~0.4°/s) so parallax is always visible. Exposure control ±3 EV
   applied pre-tonemap (panel + `exposure <ev>` command).

### 3.2 Acceptance checklist — EVERY sim must pass before it is "done"
- [ ] ≥80% of frame < 5% luminance; hot regions clip to white through bloom
- [ ] zero hand-picked colors on physical objects (temperature/velocity-derived only)
- [ ] soft volumetric edges; no geometric silhouettes readable anywhere
- [ ] motion parallax visible within 2 seconds without user input
- [ ] a random screenshot could pass as output of a research visualization tool

### 3.3 Required GLSL utilities (shared file `shaders/common.glsl`)
```glsl
// ACES filmic (Narkowicz fit) — same family used by the Event-Horizon reference
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }

// Blackbody temperature (Kelvin, ~1000..40000) to linear RGB (approx Planck locus)
vec3 blackbody(float T){
  float t = T / 100.0;
  float r = t <= 66.0 ? 1.0 : clamp(1.2929 * pow(t - 60.0, -0.1332), 0.0, 1.0);
  float g = t <= 66.0 ? clamp(0.3900 * log(t) - 0.6318, 0.0, 1.0)
                      : clamp(1.1299 * pow(t - 60.0, -0.0755), 0.0, 1.0);
  float b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.5432 * log(t - 10.0) - 1.1962, 0.0, 1.0));
  return vec3(r, g, b);
}

// value noise + fbm (3D), hash-based, for plasma/granulation/turbulence
float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
float noise3(vec3 p);   // trilinear-interpolated hash noise (standard impl)
float fbm(vec3 p);      // 4–5 octaves of noise3

// analytic ray-sphere: returns t of nearest hit or -1.0
float raySphere(vec3 ro, vec3 rd, vec3 c, float R);
```

### 3.4 Black-hole geodesic core (the anchor technique)
Backward-trace each pixel's photon with conserved h = |pos × dir|:
```glsl
vec3 p = camPos; vec3 v = rayDir;
float h2 = dot(cross(p, v), cross(p, v));
for (int i = 0; i < STEPS; i++) {          // STEPS 90–140, adaptive dt = clamp(r*0.05,…)
  float r = length(p);
  if (r < RS)   { captured = true; break; }             // event horizon
  if (r > FAR)  break;                                   // escaped → sample starfield
  vec3 a = -1.5 * RS * h2 * p / pow(r, 5.0);             // Schwarzschild bending
  v += a * dt;  vec3 pn = p + v * dt;
  // accretion disk: detect y-plane crossing with r in [R_ISCO, R_OUT]
  //   T(r) = T_in * pow(R_in / r, 0.75);                // Novikov–Thorne profile
  //   g = 1.0 / (gamma * (1.0 - dot(beta_orbital, -v))) // Doppler factor
  //   emission += blackbody(g * T) * pow(g, 3.5) * density_noise;
  p = pn;
}
color = captured ? vec3(0) : lensedStarfield(v);
color += diskEmission;                                    // HDR, feeds bloom
```
This produces photon ring, lensed far-side disk, and bright/dim Doppler asymmetry
automatically — they must EMERGE from the math, never be painted.

### 3.5 Stellar-surface core (shared by Binary Observatory & Exoplanet Lab)
Stars/planets are ANALYTIC ray-traced spheres inside one fullscreen shader (exact
intersection, zero marching cost), then shaded per pixel:
```glsl
// per sphere k at position c_k (from physics uniforms), radius R_k, temperature T_k:
//   hit -> mu = dot(normal, -rd)                        // foreshortening cosine
//   limbDark = 1.0 - 0.6 * (1.0 - mu);                  // linear law, u = 0.6
//   granulation = 0.85 + 0.3 * fbm(hitPos * kGran + advect(uTime));
//   emission = blackbody(T_k) * (T_k / T_REF)^4 * limbDark * granulation * E_HDR;
// miss -> nearest-distance corona falloff: exp(-d/R_k * kCorona) added in HDR
// nearer intersection wins (correct occlusion of the far star DURING eclipse —
// the visual eclipse and the flux model then agree by construction).
```
Planet (Exoplanet Lab): non-emissive; shade as near-black silhouette with a faint
warm terminator rim scaled by (R_s/a)² — labeled ILLUSTRATIVE in provenance.

---

## 4. ARCHITECTURE — one manifest drives everything

Terminal, instrument panel, telemetry, and shader uniforms are ALL generated from a
per-sim manifest. Integration is structural; nothing is glued per-feature.

```
src/
  core/engine.ts      fixed-timestep loop; run/pause/reset; timescale; simTime
  core/registry.ts    the four manifests
  core/terminal.ts    parser bound to registry (grammar in §6)
  core/panel.ts       instrument panel auto-generated from manifest (spec in §7)
  core/pipeline.ts    HDR quad renderer: RGBA16F → bloom → ACES → grain/vignette
  core/colorPhys.ts   blackbody, doppler, unit conversions (TS side)
  core/kepler.ts      SHARED: period/positions/projection/overlap-area utilities (§5.3)
  core/store.ts       param store: single source of truth, pub/sub, validation
  sims/<id>/manifest.ts  physics.ts  render.frag
  ui/tokens.css       design tokens (§8) — components may use ONLY tokens
tests/<id>.test.ts    physics unit tests (§11)
```

```ts
interface ParamSpec { label: string; unit: string; min: number; max: number;
                      step: number; default: number; liveApply: boolean; }
interface SimManifest {
  id: string; title: string;
  params: Record<string, ParamSpec>;
  presets: Record<string, Partial<Record<string, number>>>;
  validate?(params): string | null;      // cross-param constraint, e.g. a ≥ 1.2(R1+R2)
  commands?: Record<string, (args: string[], ctx: Ctx) => void>;  // sim-specific verbs
  physics: { init(params): State; step(state, dt, params): State;
             telemetry(state, params): [label: string, value: string][]; };
  shader: { frag: string; uniforms(state, params, camera): UniformMap; };
  chart: { title: string; yRange(state, params): [number, number];
           sample(state): { v: number; flag: boolean } };
}
```
Rules: `set <param> <value>` (terminal) and the panel slider mutate the SAME store key.
`liveApply:true` params take effect immediately (Binary/Exoplanet: recompute Ω from the
new params but KEEP current phase φ — motion stays continuous while dragging a slider).
`validate` runs on every mutation; a violated constraint rejects the change with the
message in both terminal and panel. Telemetry re-computed every frame — never cached.

---

## 5. THE FOUR SIMULATIONS

### 5.0 Unit conventions (normalized units, used everywhere below)
- **Black Hole Lab:** internal scaled units with GM human-scale (G=1, M=1000);
  display conversions: 1 length unit = 5×10⁴ km, 1 time unit = 1 h.
- **Pulsar Lab:** SI directly — seconds, degrees.
- **Binary & Exoplanet Labs:** mass in M☉, length in R☉, angles in degrees.
  The ONLY dimensional constant needed:
  **P[days] = 0.11582 · √(a[R☉]³ / M_tot[M☉])**   (Kepler III in these units;
  derivation: P = 2π√((a·R☉)³/(G·M☉·M_tot)), R☉=6.957×10⁸ m, G·M☉=1.3271×10²⁰ m³/s²).
  Speed display: v[km/s] = 2π·r[R☉]·6.957×10⁵ / P[s].
  Sim-time mapping: default pace shows one orbital period in ~12 wall-clock seconds
  (sim dt per real second = P/12), multiplied by `timescale`.

### 5.1 BLACK HOLE LAB (required — build FIRST; validates the whole pipeline)
- **Physics (test body, pure TS):** central mass M (3–50 M☉, default 8). Newtonian
  two-body for the test world: v_circ=√(GM/r), T=2π√(r³/GM), v_esc=√(2GM/r),
  ε=v²/2−GM/r, L=|r×v|; BOUND iff ε<0. Integrator: semi-implicit (symplectic) Euler,
  ≥6 substeps/frame.
- **Rendering:** §3.4. Disk R_in=3R_s (ISCO), R_out param. Starfield lensed via final
  ray direction → equirect procedural sky.
- **Params:** mass (liveApply), diskOuter, accretionRate→T_in (liveApply),
  inclination (camera preset), exposure.
- **Telemetry:** r_s (km), ISCO, photon sphere 1.5r_s; when a body exists: r, |v|,
  period, ε, L, BOUND/ESCAPE.
- **Commands:** `spawn earth` (radial drop, v=0) · `insert circular-orbit` (computes
  tangential v=√(GM/r) — never hardcoded) · presets `stable | eccentric | close-pass |
  escape` (eccentric: v_peri = v_circ·√(1+e), e=0.55; escape: 1.5·v_esc).
- **Chart:** normalized radius r(t); flag = ESCAPE.
- **Provenance:** COMPUTED: trajectory, v, T, ε, L, geodesic lensing (approx GR).
  ILLUSTRATIVE: disk turbulence texture, display scaling. NOT MODELED: Kerr spin,
  MHD, Hawking radiation.

### 5.2 PULSAR SIGNAL LAB (required)
- **Physics:** spin axis +Y; ω=2π/P; magnetic axis m(φ)=(sinα·cosφ, cosα, sinα·sinφ),
  beams ±m; observer o=(sin i, cos i, 0); θ = min angle(±m, o);
  I=exp(−θ²/2σ²), σ=β/2; DETECTED iff θ≤β. Analytic silence check:
  min-sep = min(|i−α|, |180−α−i|) > β ⇒ permanently quiet.
- **Presets:** canonical P=1.0s α=45° β=12° i=48° (one pulse/period, θ_min=3°) ·
  fast P=0.15s (same geometry) · silent P=1.0 α=15° β=8° i=90° (min-sep 75°: star spins,
  chart flat — show the analytic line in telemetry; it's a top demo moment).
- **Rendering:** star = tiny intense core (a few pixels at ~50× HDR white — real NS is
  10 km, NOT a big sphere) inside a **volumetric raymarched magnetosphere**: emission ∝
  exp(−angle(sample, beamAxis)²/2σ²)·r⁻²·fbm(advected). Observer sightline = thin dashed
  guide + reticle whose brightness = the SAME computed I as the chart.
- **Params:** P (0.05–10 s), α, β, i — all liveApply.
- **Telemetry:** P, 1/P, phase°, θ°, min-sep° (analytic), I, ● PULSE DETECTED / — quiet.
- **Chart:** I(t), yRange [0, 1.05]; flag = detected. Window ≈ 3.2·P.
- **Tests:** §11.

### 5.3 ECLIPSING BINARY OBSERVATORY (required — third module)

Stable Keplerian two-star system. NOT an inspiral: **positions are closed-form
functions of time — no integrator exists in this module** (eliminates drift bugs and
makes periodicity exact by construction).

**Physics (all in core/kepler.ts + sims/binary/physics.ts):**
- Total mass M = m₁+m₂. Barycentric radii: **r₁ = a·m₂/M, r₂ = a·m₁/M** (so m₁r₁=m₂r₂).
- Period: **P = 0.11582·√(a³/M) days** (§5.0). Phase **φ(t) = 2π·t/P** (mod 2π).
- Positions (circular orbit in x–z plane, barycenter at origin, normal +Y):
  **s₁ = −r₁·(cos φ, 0, sin φ)**, **s₂ = +r₂·(cos φ, 0, sin φ)**.
- Orbital speeds: **v_k = 2π·r_k/P** (display km/s per §5.0).
- Observer (same convention as pulsar): **ô = (sin i, cos i, 0)**; i=0° face-on,
  i=90° edge-on.
- Relative vector d = s₂−s₁ (|d| = a). Line-of-sight offset **d_los = d·ô**
  (d_los>0 ⇒ star 2 nearer ⇒ star 1 is the occulted/back star).
  Projected separation **Δ = |d − (d·ô)ô|**. Analytic minimum over a period:
  **Δ_min = a·|cos i|** ⇒ eclipses occur iff **a·cos i < R₁+R₂** (show this line in
  telemetry — it is the binary's version of the pulsar's silence proof).
- Circle-overlap (lens) area for front radius R_f, back radius R_b, distance Δ:
  - Δ ≥ R_f+R_b → A = 0
  - Δ ≤ |R_f−R_b| → A = π·min(R_f,R_b)²
  - else A = R_f²·acos((Δ²+R_f²−R_b²)/(2ΔR_f)) + R_b²·acos((Δ²+R_b²−R_f²)/(2ΔR_b))
           − ½·√((−Δ+R_f+R_b)(Δ+R_f−R_b)(Δ−R_f+R_b)(Δ+R_f+R_b))
    (clamp both acos arguments to [−1,1] — grazing-contact float safety).
- Luminosities (Stefan–Boltzmann, uniform disk): **L_k = R_k²·(T_k/5772)⁴** (arbitrary
  normalization cancels). Normalized total flux:
  **F = 1 − (L_back/(L₁+L₂)) · A(Δ,R_front,R_back)/(π·R_back²)**; F=1 out of eclipse.
- Eclipse label: occulted star with higher surface brightness (∝T⁴) ⇒ **PRIMARY**,
  else **SECONDARY**; no overlap ⇒ NONE.

**Params (all editable, all liveApply; φ preserved on change):**
| key | label | unit | range | default |
|---|---|---|---|---|
| m1, m2 | Mass 1 / 2 | M☉ | 0.2–10 | 2.0 / 1.0 |
| R1, R2 | Radius 1 / 2 | R☉ | 0.2–5 | 1.6 / 0.9 |
| T1, T2 | Temperature 1 / 2 | K | 3000–12000 | 7200 / 4800 |
| a | Separation | R☉ | 4–40 | 10 |
| inc | Inclination | ° | 0–90 | 86 |

`validate`: reject any change making **a < 1.2·(R₁+R₂)** with
`Separation must exceed 1.2 × (R1 + R2) — contact binaries are not modeled.`

**Presets:** `algol` m=3.7/0.8, R=2.9/3.5, T=12000/4500, a=14, i=82 (deep primary,
shallow secondary) · `twins` m=1/1, R=1/1, T=5800/5800, a=8, i=88 (equal dips) ·
`grazing` twins with a=10, i=79 (partial, V-shaped dips) · `face-on` twins with i=25
(flat curve; telemetry proves why: Δ_min = 9.1 R☉ > R₁+R₂ = 2 R☉).

**Telemetry:** P (days) · r₁, r₂ (R☉) · v₁, v₂ (km/s) · Δ_min = a·cos i vs R₁+R₂
(eclipse-possible line) · current Δ (R☉) · eclipse status NONE/●PRIMARY/●SECONDARY ·
normalized flux F · L₁/L₂ ratio.

**Commands:** `load binary` · presets above · `set <param> <value>` for the 8 params.

**Chart:** F(t), yRange [max(0.0, 1−1.6·depth_max), 1.03] auto-computed from current
params (depth_max = deepest possible eclipse); flag = in-eclipse. Window ≈ 1.6·P.

**Rendering (§3.5, cinematic without fake physics claims):** both stars analytic-traced
in one fullscreen shader; color strictly blackbody(T_k); per-area brightness ∝ T_k⁴ so
the hot star is genuinely, visibly hotter; granulation fbm + linear limb darkening
(u=0.6) + corona falloff. Nearer-hit occlusion makes the on-screen eclipse and the
flux dip coincide by construction. Overlay guides (allowed): two faint elliptical
orbit paths, small barycenter cross, dashed observer sightline + reticle whose
brightness = F (the same number as the chart). Camera default slightly above plane
(~18°) so both the orbit geometry AND the eclipse alignment read clearly.
**Provenance:** COMPUTED: Kepler orbits, projected overlap, uniform-disk flux, eclipse
classification. ILLUSTRATIVE: granulation, corona, rendered limb darkening (the flux
model is uniform-disk). NOT MODELED: tidal (Roche) distortion, reflection effect,
eccentric orbits, mass transfer.

### 5.4 EXOPLANET TRANSIT LAB (OPTIONAL stretch — only after 5.1–5.3 pass §3.2)

Host star fixed at origin (stellar wobble NOT MODELED — declared); planet on a circular
Keplerian orbit; same projection machinery as §5.3 — **reuses core/kepler.ts wholesale**
(planet = zero-luminosity body: L_p = 0, M ≈ M_s for the period).

**Physics:**
- P = 0.11582·√(a³/M_s) days; planet position s_p = a·(cos φ, 0, sin φ); ô as above.
- Impact parameter **b = a·cos i / R_s**; transit occurs iff **b < 1 + R_p/R_s**.
- Baseline flux (REQUIRED): uniform disk — same lens formula, occulted star = host:
  **F = 1 − A(Δ, R_p, R_s)/(π·R_s²)**; mid-transit full depth **δ = (R_p/R_s)²**.
- Limb-darkened tier (OPTIONAL, "if feasible" per owner): quadratic law
  I(μ) = 1 − u₁(1−μ) − u₂(1−μ)², defaults u₁=0.40, u₂=0.26 (solar-ish);
  disk-average Ī = 1 − u₁/3 − u₂/6; small-planet approximation
  **F = 1 − (A/(πR_p²)) · δ · I(μ₀)/Ī**, μ₀ = √(1−(Δ/R_s)²) at planet center
  (valid for R_p/R_s ≤ 0.25 — our whole param range). Produces the characteristic
  round-bottomed transit vs the uniform model's flat bottom.
- Transit duration (telemetry): **T_dur = (P/π)·asin(√((R_s+R_p)² − (b·R_s)²)/a)**.

**Params:** R_s (0.5–2 R☉, def 1.0) · T_s (3000–12000 K, def 5772) · M_s (0.3–3 M☉,
def 1.0) · R_p (0.02–0.25 R☉, def 0.10 ≈ 1 R_Jup) · a (4–60 R☉, def 10) · inc (80–90°,
def 90). All liveApply. `validate`: a > 2·R_s.

**Presets:** `hot-jupiter` defaults (P=3.66 d, δ=1.0%) · `super-earth` R_p=0.035
(δ=0.12% — demonstrates why transit photometry is hard; chart auto-zoom makes it
visible) · `grazing` i=84.3 with a=10 (b≈1) · `no-transit` i=80 with a=10 (b=1.74:
orbit runs, curve stays flat — the inclination kill-switch the owner requires).

**Telemetry:** P (days) · b · transit possible? (b vs 1+R_p/R_s) · δ predicted (%) ·
T_dur (h) · current Δ/R_s · F · status ● IN TRANSIT / — out of transit.

**Chart:** F(t), yRange auto [1 − 1.6·δ, 1 + 0.2·δ] (CRITICAL: fixed 0–1 axes make a
1% dip invisible); flag = in transit. Window ≈ 1.4·P.

**Rendering:** §3.5 with one emissive star (granulation, limb darkening, corona) and
one silhouette planet; during transit the planet visibly crosses the stellar disk —
the on-screen crossing IS the flux dip. Faint orbit guide + observer reticle = F.
**Provenance:** COMPUTED: Kepler orbit, impact parameter, overlap flux (+LD tier if
built), depth, duration. ILLUSTRATIVE: planet terminator rim, granulation.
NOT MODELED: stellar wobble, eccentricity, atmospheres, starspots.

---

## 6. TERMINAL SPEC

Grammar (exact-match after lowercasing + whitespace collapse; no NL, no free text):
```
help | modules | load <blackhole|pulsar|binary|exoplanet> | run | pause | reset
preset <name>            (active sim's presets)
set <param> <value>      (numeric params of active sim, validated vs range + validate())
timescale <0.25..8> | exposure <-3..3>
+ sim-specific verbs from the manifest (e.g. spawn earth, insert circular-orbit)
```
- Unknown input → EXACTLY: `Unknown command. Type help.`
- Out-of-range → `<label> must be between <min> and <max> <unit>.`
- Cross-param violation → the manifest's validate() message verbatim.
- `load exoplanet` before M7 is built → `EXOPLANET TRANSIT LAB — NOT INSTALLED IN THIS BUILD`
- Every successful command prints its computed consequence, e.g.
  `Inclination = 79.0° — min projected separation 1.91 R☉ < R1+R2 = 2.00 R☉: eclipses occur.`
- Up/down arrow history. `help` lists global then active-sim commands, aligned columns.
- Loading a sim unregisters the previous sim's scope automatically (registry-driven).

## 7. INSTRUMENT PANEL SPEC

Fixed right column (340 px). Three stacked groups, generated from the manifest:
1. **MODULE** — title, status LED (● RUNNING pulses / ○ PAUSED static), preset chips.
2. **PARAMETERS** (editable) — one row per param: label, slider, numeric input, unit.
   Slider drag updates the store per-frame (liveApply) — the sim visibly changes WHILE
   dragging (e.g. dragging `inc` on the binary makes eclipses appear/disappear live,
   with the chart responding in the same frame). Rejected values (validate()) flash the
   row with the error message. Terminal `set` moves the slider; the slider "types" into
   the same store. They can never disagree.
3. **TELEMETRY** (read-only) — tabular-numeral values recomputed every frame; section
   subheads; alert values (ESCAPE, PULSE DETECTED, ● PRIMARY/SECONDARY, IN TRANSIT) in
   accent color.
Footer: provenance note (COMPUTED / ILLUSTRATIVE / NOT MODELED) in 9.5 px dim text.

## 8. UI DESIGN SYSTEM (tokens are law; components may not invent values)

```css
--bg:#05070B;            --panel:rgba(13,18,26,0.72);  --line:rgba(148,178,218,0.12);
--text:#C7D3E3;          --text-dim:#66788F;           --accent:#FFB454; /* phosphor amber — the ONLY accent */
--error:#FF6B6B;         --radius:6px;                 --grid:8px;
```
- Type: **JetBrains Mono** for ALL data/terminal/telemetry (`font-variant-numeric:
  tabular-nums` everywhere numbers update); **Space Grotesk** for the MANAS wordmark only.
- 1 px hairline borders; blur(16px) panels; NO glow/shadow effects on chrome (glow
  belongs to the simulation, not the UI); no second accent color anywhere.
- Reference aesthetic: mission-control flight software (SpaceX dash, NASA telemetry).
  Anti-reference: game HUDs, neon cyberpunk, gradient buttons.
- Layout: canvas full-bleed under everything; panel right 340 px; terminal bottom-left
  (~460×280, collapsible); chart bottom strip between them (~180 px); wordmark + module
  name top-left; run/pause/timescale/exposure top-right.
- **M0 gate:** build 2 static HTML mockups (fake data, no engine) from these tokens;
  owner picks one BEFORE any engine code. The chosen mockup's CSS becomes `ui/tokens.css`.

## 9. MILESTONES & GATES (one per builder session; screenshot at every gate)

| M | Deliverable | Gate (owner judges) |
|---|-------------|---------------------|
| M0 | tokens + 2 static mockups | pick one; freeze tokens |
| M1 | HDR pipeline: one emissive test blob → bloom → ACES → grain | "does light itself look real?" |
| M2 | engine + terminal + auto-generated panel on a dummy manifest | typing `set x 5` moves slider & uniform |
| M3 | **Black Hole Lab** complete | §3.2 checklist — GO/NO-GO for the whole approach |
| M4 | Pulsar Signal Lab | §3.2 checklist + physics tests green |
| M5 | Eclipsing Binary Observatory | §3.2 checklist + physics tests green; drag-inc demo works |
| M6 | Tauri wrap → .exe + web deploy (3 sims shippable) | both artifacts open and run |
| M7 | Exoplanet Transit Lab (stretch) | §3.2 + tests; only if M3–M5 passed |

## 10. DEPENDENCY ORDER & RISKS

**Dependency chain:** pipeline (M1) ← everything · store/terminal/panel (M2) ← all sims
· `core/kepler.ts` is written in M5 and REUSED by M7 (period, positions, projection,
overlap area — the exoplanet lab is ~70% shared code, which is why it is cheap) ·
§3.5 two-sphere shader template written in M5, parameterized in M7.

**Risk register (highest first):**
1. **BH geodesic shader (M3)** — the only genuinely hard renderer. Mitigations:
   skeleton in §3.4 is complete; run at 0.5–0.75× res; STEPS quality toggle
   (Restrained/Cinematic/Maximal); GO/NO-GO gate contains the blast radius to one session.
2. **Builder regression to meshes** — the historical failure mode (4 occurrences).
   Mitigation: §11-protocol opening sentence + §3.1 law; reject at gate.
3. **Overlap-area float safety (M5/M7)** — acos domain errors at grazing contact.
   Mitigation: clamp specified in §5.3; `grazing` preset exists precisely to test it.
4. **Live param edits corrupting phase (M5/M7)** — changing a or masses mid-orbit.
   Mitigation: closed-form positions make state = (φ, params); keep φ, recompute
   everything else. No integrator exists to corrupt.
5. **Exoplanet dip invisibility (M7)** — 1% dips on a 0–1 axis. Mitigation: chart
   yRange is a manifest function; auto-zoom specified.
6. **Tauri/Windows toolchain (M6)** — Rust build friction. Mitigation: Electron
   fallback is pre-approved; M6 contains only packaging, no features.
7. **Binary visual flatness risk (M5)** — two small spheres can look sparse.
   Mitigation: granulation + corona + limb darkening from §3.5, barycenter guides,
   camera slightly above plane; the eclipse moment (one star sliding behind the other
   while the chart dips in sync) is the hero shot.

## 11. TESTING (vitest; physics only; no rendering tests)
Written BEFORE visuals per module; `npm test` and `npm run build` green at every gate.
- **Black hole:** v_circ/period/v_esc formulas; circular insertion tangential (v·r≈0),
  |v|=√(GM/r); symplectic energy drift <2% over 50k steps; eccentric r-variation >30%
  and faster at periapsis; escape preset unbound (ε>0, r grows).
- **Pulsar:** canonical = exactly N pulse windows in N periods (count from t=P/2);
  fast = 20 windows in 3 s vs canonical 3; silent max I < 1e-10 over a period with
  min-sep = 75°; peak at φ=0 with θ=|i−α|=3°; phase ∈ [0,2π).
- **Binary (all five owner-required cases + invariants):**
  1. no eclipse at low inclination: defaults with i=30° → F ≡ 1 (max |1−F| < 1e-12
     sampled over a full period)
  2. eclipse near edge-on: i=89° → min F < 1
  3. deeper primary when brighter star occulted: preset `algol`-like geometry →
     depth(hot star occulted) > depth(cool star occulted)
  4. periodicity: positions(t) vs positions(t+P) agree to 1e-9; F(t)=F(t+P)
  5. Kepler: P(a=10, M=2) = 2.594 d ±0.1%; P² ∝ a³ (doubling a multiplies P by 2^1.5)
  - invariants: m₁r₁ = m₂r₂; r₁+r₂ = a; Δ_min = a·cos i (numeric min over φ matches
    analytic to 1e-9); overlap area A(0,R,R)=πR², A(Δ≥R_f+R_b)=0, A symmetric in
    (R_f,R_b); flux bounds 0 < F ≤ 1.
- **Exoplanet:** mid-transit uniform depth = (R_p/R_s)² exactly (i=90);
  no transit iff b > 1+R_p/R_s (flat curve either side of the boundary ±ε);
  T_dur formula vs numeric crossing times ±1%; LD tier (if built): transit bottom
  rounded (F at Δ=0 differs from F at Δ=0.5R_s) and total depth > uniform depth
  at center for u₁,u₂ > 0.

## 12. DELEGATION PROTOCOL (how to run builder AIs against this spec)
1. One milestone per session. Paste §1–3 + the milestone's sections only.
2. Open each prompt with: *"Follow MANAS_BUILD_SPEC.md exactly. Hero visuals must be
   fullscreen fragment shaders — if you find yourself creating a three.js Mesh, Sprite,
   or PointsMaterial for a star/disk/beam/planet, stop: that violates §3.1."*
3. Require: tests green → build green → screenshot → judge against §3.2 yourself.
   A failed checklist means iterate the shader, never "move on and polish later".
4. Never let a builder redefine scope, add sims, add pages, or introduce a second
   accent color. Reject silently clever "improvements" to §6's exact strings.

## 13. CURRENT REPO — KEEP / DISCARD
- KEEP: Vite/vitest scaffolding, package.json, .claude/launch.json (port 5199),
  tests/pulsar.test.js (still valid against §5.2), terminal dispatcher pattern,
  the quality toggle idea (Restrained/Cinematic/Maximal).
- DISCARD: all mesh/sprite scene files (src/sim/*/scene.js), current styles.css
  (replace with tokens), src/stage.js mesh stage (replace with core/pipeline.ts),
  screenshot.cjs/png, src/audio.js (audio is cut), any Solar Event Lab remnants
  (module cut in v1.1).
- Black-hole orbit physics existed previously with full tests matching §5.1 —
  rebuild from this spec; constants and test expectations here are authoritative.
