import { getKeplerPeriodDays, getOrbitalSpeed } from '../../core/kepler.js';

export function computeBinaryPhysics(params, simTime) {
  const { m1, m2, R1, R2, T1, T2, a, inc } = params;
  
  const M = m1 + m2;
  const r1 = a * m2 / M;
  const r2 = a * m1 / M;
  
  const P = getKeplerPeriodDays(a, M);
  const phase = (2 * Math.PI * simTime / P) % (2 * Math.PI);
  
  const v1 = getOrbitalSpeed(r1, P);
  const v2 = getOrbitalSpeed(r2, P);
  
  const incRad = inc * Math.PI / 180;
  const o = [Math.sin(incRad), Math.cos(incRad), 0];
  
  const s1 = [-r1 * Math.cos(phase), 0, -r1 * Math.sin(phase)];
  const s2 = [r2 * Math.cos(phase), 0, r2 * Math.sin(phase)];
  
  const d = [s2[0] - s1[0], s2[1] - s1[1], s2[2] - s1[2]];
  const d_los = d[0]*o[0] + d[1]*o[1] + d[2]*o[2];
  
  const proj = [d[0] - d_los*o[0], d[1] - d_los*o[1], d[2] - d_los*o[2]];
  const delta = Math.sqrt(proj[0]*proj[0] + proj[1]*proj[1] + proj[2]*proj[2]);
  
  const delta_min = a * Math.abs(Math.cos(incRad));
  const eclipse_possible = delta_min < (R1 + R2);
  
  const L1 = R1*R1 * Math.pow(T1/5772, 4);
  const L2 = R2*R2 * Math.pow(T2/5772, 4);
  
  let R_f, R_b, L_b, frontId;
  if (d_los > 0) {
    R_f = R2; R_b = R1; L_b = L1; frontId = 2;
  } else {
    R_f = R1; R_b = R2; L_b = L2; frontId = 1;
  }
  
  let A = 0;
  if (delta >= R_f + R_b) {
    A = 0;
  } else if (delta <= Math.abs(R_f - R_b)) {
    A = Math.PI * Math.min(R_f, R_b) ** 2;
  } else {
    const term1 = R_f*R_f * Math.acos(Math.max(-1, Math.min(1, (delta*delta + R_f*R_f - R_b*R_b)/(2*delta*R_f))));
    const term2 = R_b*R_b * Math.acos(Math.max(-1, Math.min(1, (delta*delta + R_b*R_b - R_f*R_f)/(2*delta*R_b))));
    const s = Math.sqrt(Math.max(0, (-delta+R_f+R_b)*(delta+R_f-R_b)*(delta-R_f+R_b)*(delta+R_f+R_b)));
    A = term1 + term2 - 0.5 * s;
  }
  
  const F = 1 - (L_b / (L1 + L2)) * (A / (Math.PI * R_b*R_b));
  
  let eclipse_status = 'NONE';
  if (A > 0) {
    const T_back = frontId === 2 ? T1 : T2;
    const T_front = frontId === 2 ? T2 : T1;
    eclipse_status = T_back > T_front ? 'PRIMARY' : 'SECONDARY';
  }
  
  return {
    P, r1, r2, v1, v2, delta_min, eclipse_possible, delta, F, eclipse_status, L1, L2, phase, s1, s2, frontId, d_los
  };
}
