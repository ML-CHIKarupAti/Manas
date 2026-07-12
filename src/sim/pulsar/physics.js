// Pulsar Signal Lab — pure deterministic physics. No rendering imports.
//
// Geometry: spin axis is world +Y. The magnetic axis is tilted alpha degrees
// from the spin axis and rotates about it with phase(t) = omega * t.
// Two opposed emission beams point along +m and -m. A fixed observer
// direction is defined by inclination i from the spin axis. Signal intensity
// at the observer is a Gaussian in the angular separation theta between the
// nearest beam and the observer direction.

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export const PRESETS = {
  canonical: { P: 1.0, alpha: 45, beta: 12, inc: 48 },
  fast: { P: 0.15, alpha: 45, beta: 12, inc: 48 },
  silent: { P: 1.0, alpha: 15, beta: 8, inc: 90 },
};

export const PARAM_LIMITS = {
  P: [0.05, 10],
  alpha: [0, 90],
  beta: [1, 45],
  inc: [0, 90],
};

export function phaseAt(P, t) {
  const ph = ((TAU / P) * t) % TAU;
  return ph < 0 ? ph + TAU : ph;
}

// Unit magnetic-axis direction at a given rotation phase (radians).
export function magneticAxis(alphaDeg, phase) {
  const a = alphaDeg * DEG;
  return [Math.sin(a) * Math.cos(phase), Math.cos(a), Math.sin(a) * Math.sin(phase)];
}

// Fixed unit observer direction from inclination (degrees from spin axis).
export function observerDir(incDeg) {
  const i = incDeg * DEG;
  return [Math.sin(i), Math.cos(i), 0];
}

// Angular separations (radians) between the observer and each of the two beams.
export function beamSeparations(state, t) {
  const m = magneticAxis(state.alpha, phaseAt(state.P, t));
  const o = observerDir(state.inc);
  const d = Math.max(-1, Math.min(1, m[0] * o[0] + m[1] * o[1] + m[2] * o[2]));
  const t1 = Math.acos(d);
  return [t1, Math.PI - t1]; // second beam is -m
}

// Gaussian intensity in [0,1]; sigma = beta/2 so the pulse falls to ~13.5%
// of peak at theta = beta (the nominal beam edge).
export function intensityFromTheta(thetaRad, betaDeg) {
  const sigma = (betaDeg * DEG) / 2;
  return Math.exp(-(thetaRad * thetaRad) / (2 * sigma * sigma));
}

// Full signal sample at time t. This single function drives the chart, the
// PULSE DETECTED state, and every synchronized visual cue.
export function sample(state, t) {
  const phase = phaseAt(state.P, t);
  const [s1, s2] = beamSeparations(state, t);
  const theta = Math.min(s1, s2);
  return {
    phase,
    theta,
    intensity: intensityFromTheta(theta, state.beta),
    detected: theta <= state.beta * DEG,
  };
}

// Analytic minimum beam–observer separation over a full rotation (degrees).
// Beam 1 reaches |i - alpha|; beam 2 (at 180 - alpha from +Y) reaches
// |180 - alpha - i|. If this exceeds beta, the pulsar is silent for this
// observer regardless of time.
export function minSeparationDeg(state) {
  return Math.min(Math.abs(state.inc - state.alpha), Math.abs(180 - state.alpha - state.inc));
}

export function isGeometrySilent(state) {
  return minSeparationDeg(state) > state.beta;
}
