export function getKeplerPeriodDays(a, mTot) {
  // P[days] = 0.11582 · √(a[R☉]³ / M_tot[M☉])
  return 0.11582 * Math.sqrt(Math.pow(a, 3) / mTot);
}

export function getOrbitalSpeed(r, pDays) {
  // v[km/s] = 2π·r[R☉]·6.957×10⁵ / P[s]
  const pSeconds = pDays * 86400;
  return (2 * Math.PI * r * 695700) / pSeconds;
}
