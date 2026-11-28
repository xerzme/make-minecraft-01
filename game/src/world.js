// The voxel world: two islands mirrored across the void. The deep isle rises out of the dark, its
// Ember veins buried a few blocks down; the high isle hangs upside down, its underside the only place
// Glimmer grows. The grid stores one byte per cell and remembers where every shard was born.

import { BLOCK, DEEP, HIGH, WORLD } from './config.js';
import { fbm, mulberry32 } from './rng.js';

export function createWorld(seed) {
  const { width, height, depth } = WORLD;
  const cells = new Uint8Array(width * height * depth);
  const shardSeeds = [];
  let version = 0;

  const index = (x, y, z) => x + z * width + y * width * depth;

  function get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= width || y >= height || z >= depth) return BLOCK.AIR;
    return cells[index(x, y, z)];
  }

  function set(x, y, z, id) {
    if (x < 0 || y < 0 || z < 0 || x >= width || y >= height || z >= depth) return;
    cells[index(x, y, z)] = id;
    version += 1;
  }

  function isSolid(x, y, z) {
    const id = get(x, y, z);
    return id !== BLOCK.AIR;
  }

  const rng = mulberry32(seed * 2654435761 + 97);

  // --- the deep isle ---------------------------------------------------------------------------------
  function deepColumn(x, z) {
    const nx = (x - DEEP.centerX) / DEEP.radiusX;
    const nz = (z - DEEP.centerZ) / DEEP.radiusZ;
    const distance = Math.hypot(nx, nz);
    const shape = fbm(x * 0.085, z * 0.085, seed + 11);
    const edge = distance + shape * 0.19;
    if (edge >= 1) return null;
    const dome = 1 - edge;
    const top = Math.round(
      DEEP.surface + fbm(x * 0.055 + 31, z * 0.055 - 13, seed + 3) * 3.2 + dome * 1.6,
    );
    const thickness = 3 + Math.round(dome * 5.4);
    return { top, thickness, edge };
  }

  function highColumn(x, z) {
    const nx = (x - HIGH.centerX) / HIGH.radiusX;
    const nz = (z - HIGH.centerZ) / HIGH.radiusZ;
    const distance = Math.hypot(nx, nz);
    const shape = fbm(x * 0.075 - 21, z * 0.075 + 29, seed + 19);
    const edge = distance + shape * 0.17;
    if (edge >= 1) return null;
    const dome = 1 - edge;
    const underside = Math.round(
      HIGH.underside - fbm(x * 0.06 - 17, z * 0.06 + 23, seed + 5) * 3 - dome * 1.3,
    );
    const thickness = 3 + Math.round(dome * 5.4);
    return { underside, thickness, edge };
  }

  const deepColumns = [];
  const highColumns = [];

  for (let z = 0; z < depth; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const deep = deepColumn(x, z);
      if (deep !== null) {
        deepColumns.push({ x, z, ...deep });
        for (let y = deep.top - deep.thickness + 1; y <= deep.top; y += 1) {
          let id = BLOCK.SLATE;
          if (y === deep.top) id = BLOCK.VERDANT;
          else if (y >= deep.top - 2) id = BLOCK.LOAM;
          else if (fbm(x * 0.22, (z + y) * 0.22, seed + 41) > 0.46) id = BLOCK.CHALK;
          set(x, y, z, id);
        }
      }

      const high = highColumn(x, z);
      if (high !== null) {
        highColumns.push({ x, z, ...high });
        for (let y = high.underside; y < high.underside + high.thickness; y += 1) {
          let id = BLOCK.SLATE;
          if (y === high.underside) id = BLOCK.VERDANT;
          else if (y <= high.underside + 2) id = BLOCK.LOAM;
          else if (fbm(x * 0.2 + y * 0.11, z * 0.2, seed + 53) > 0.44) id = BLOCK.CHALK;
          set(x, y, z, id);
        }
      }
    }
  }

  // Scattered boulders and hanging chalk teeth break the smooth rims into landmarks.
  for (let i = 0; i < 26 && deepColumns.length > 0; i += 1) {
    const column = deepColumns[Math.floor(rng() * deepColumns.length)];
    const size = 1 + Math.floor(rng() * 2);
    for (let k = 0; k < size; k += 1) {
      const x = column.x + Math.floor(rng() * 3) - 1;
      const z = column.z + Math.floor(rng() * 3) - 1;
      if (get(x, column.top + 1 + k, z) !== BLOCK.AIR) continue;
      set(x, column.top + 1 + k, z, rng() < 0.5 ? BLOCK.CHALK : BLOCK.SLATE);
    }
  }
  for (let i = 0; i < 20 && highColumns.length > 0; i += 1) {
    const column = highColumns[Math.floor(rng() * highColumns.length)];
    const length = 1 + Math.floor(rng() * 2);
    for (let k = 1; k <= length; k += 1) {
      if (get(column.x, column.underside - k, column.z) !== BLOCK.AIR) break;
      set(column.x, column.underside - k, column.z, BLOCK.CHALK);
    }
  }

  // --- shards: Glimmer only above, Ember only below ------------------------------------------------
  const farFromRim = (column) => column.edge < 0.82;
  const glimmerSpots = highColumns.filter(farFromRim);
  const emberSpots = deepColumns.filter(farFromRim);

  for (let i = 0; i < 12 && glimmerSpots.length > 0; i += 1) {
    const spot = glimmerSpots.splice(Math.floor(rng() * glimmerSpots.length), 1)[0];
    const positions = [
      [spot.x, spot.underside, spot.z],
      [spot.x, spot.underside + 1, spot.z],
    ];
    if (rng() < 0.55) positions.push([spot.x + 1, spot.underside, spot.z]);
    for (const [x, y, z] of positions) {
      set(x, y, z, BLOCK.GLIMMER);
      shardSeeds.push({ type: BLOCK.GLIMMER, x, y, z });
    }
  }

  for (let i = 0; i < 12 && emberSpots.length > 0; i += 1) {
    const spot = emberSpots.splice(Math.floor(rng() * emberSpots.length), 1)[0];
    const y = spot.top - 2 - Math.floor(rng() * 2);
    const positions = [
      [spot.x, y, spot.z],
      [spot.x, y + 1, spot.z],
    ];
    if (rng() < 0.5) positions.push([spot.x, y, spot.z + 1]);
    for (const [x, py, z] of positions) {
      set(x, py, z, BLOCK.EMBER);
      shardSeeds.push({ type: BLOCK.EMBER, x, y: py, z });
    }
  }

  function surfaceBelow(x, z, fromY = WORLD.height - 1) {
    for (let y = Math.min(fromY, height - 1); y >= 0; y -= 1) {
      if (isSolid(x, y, z)) return y;
    }
    return -1;
  }

  function highestSolid(x, z) {
    for (let y = height - 1; y >= 0; y -= 1) if (isSolid(x, y, z)) return y;
    return -1;
  }

  return {
    get,
    set,
    isSolid,
    surfaceBelow,
    highestSolid,
    width,
    height,
    depth,
    seed,
    shardSeeds,
    get version() {
      return version;
    },
  };
}

/** Cast a ray through the grid and return the first solid voxel and the face it was entered by. */
export function raycastVoxel(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = direction.x > 0 ? 1 : -1;
  const stepY = direction.y > 0 ? 1 : -1;
  const stepZ = direction.z > 0 ? 1 : -1;

  const deltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);

  const boundary = (value, step) => (step > 0 ? Math.floor(value) + 1 - value : value - Math.floor(value));
  let distanceX = direction.x === 0 ? Infinity : boundary(origin.x, stepX) * deltaX;
  let distanceY = direction.y === 0 ? Infinity : boundary(origin.y, stepY) * deltaY;
  let distanceZ = direction.z === 0 ? Infinity : boundary(origin.z, stepZ) * deltaZ;

  let normal = { x: 0, y: 0, z: 0 };
  if (world.isSolid(x, y, z)) return { x, y, z, normal };

  for (let travelled = 0; travelled <= maxDistance; ) {
    if (distanceX < distanceY && distanceX < distanceZ) {
      x += stepX;
      travelled = distanceX;
      distanceX += deltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (distanceY < distanceZ) {
      y += stepY;
      travelled = distanceY;
      distanceY += deltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      travelled = distanceZ;
      distanceZ += deltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
    if (travelled > maxDistance) break;
    if (world.isSolid(x, y, z)) return { x, y, z, normal };
  }
  return null;
}
