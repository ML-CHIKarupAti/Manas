export const PRESETS = {
  supermassive: { mass: 4.3e6, spin: 0.9 }, // e.g. Sgr A*
  stellar: { mass: 10, spin: 0 },
};

export function sample(state, simTime) {
  // Calculate Schwarzschild radius (simplified arbitrary units)
  const rs = 2.0 * state.mass * 0.000001; 
  return {
    ...state,
    clock: simTime,
    radius: rs
  };
}
