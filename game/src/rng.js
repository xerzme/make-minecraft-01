// Small deterministic randomness: a seeded generator for placement choices and smooth value noise for
// the islands' shapes, so a seed always builds the same two skies.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Value noise in [-1, 1], smooth between whole lattice corners. */
export function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return (top + (bottom - top) * fz) * 2 - 1;
}

/** Three octaves of value noise, roughly [-1, 1]. */
export function fbm(x, z, seed) {
  return (
    valueNoise(x, z, seed) * 0.62 +
    valueNoise(x * 2.1 + 17, z * 2.1 - 9, seed + 101) * 0.26 +
    valueNoise(x * 4.3 - 31, z * 4.3 + 23, seed + 211) * 0.12
  );
}

/** Stable 0..1 variation for a block, used to shade instances without randomness in the renderer. */
export function blockVariation(x, y, z) {
  return hash2(x + Math.imul(y, 92837111), z - Math.imul(y, 689287499), 7);
}
