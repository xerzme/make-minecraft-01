// Every number and name the game shares: the size of the world, the block palette, the physics that
// bends gravity, the goal, and the keys. Nothing here touches the DOM or three.js.

export const WORLD = { width: 48, height: 64, depth: 48 };
export const STEP = 1 / 60;

// Two skies: the deep isle below, the high isle hanging upside down above it, and the void between.
export const DEEP = { centerX: 24, centerZ: 24, radiusX: 18.5, radiusZ: 17, surface: 17 };
export const HIGH = { centerX: 24.5, centerZ: 25, radiusX: 16, radiusZ: 16.5, underside: 42 };

export const PHYSICS = {
  gravity: 30,
  jump: 9.2,
  walk: 5.4,
  sprint: 8,
  damp: 11,
  halfWidth: 0.3,
  halfHeight: 0.88,
  eye: 0.68,
  reach: 6.5,
};

export const FLIP = { cooldown: 1.1, kick: 6.5 };
export const VOID = { low: -8, high: 72 };
export const GOAL = { glimmer: 5, ember: 5 };

export const BLOCK = {
  AIR: 0,
  VERDANT: 1,
  LOAM: 2,
  SLATE: 3,
  CHALK: 4,
  KILN: 5,
  GLIMMER: 6,
  EMBER: 7,
};

// id -> the block's public self. Colours are ours; the shard blocks glow a little.
export const BLOCKS = [
  { id: 'air', name: 'Air', solid: false, color: 0x000000, shard: false },
  { id: 'verdant', name: 'Verdant', solid: true, color: 0x71b25b, shard: false },
  { id: 'loam', name: 'Loam', solid: true, color: 0x8a6040, shard: false },
  { id: 'slate', name: 'Slate', solid: true, color: 0x59657a, shard: false },
  { id: 'chalk', name: 'Chalk', solid: true, color: 0xc9c5b4, shard: false },
  { id: 'kiln', name: 'Kiln', solid: true, color: 0xc08b5c, shard: false },
  { id: 'glimmer', name: 'Glimmer', solid: true, color: 0x62e9dc, shard: true },
  { id: 'ember', name: 'Ember', solid: true, color: 0xf18a3f, shard: true },
];

// The five blocks that can be carried and placed: a starting stack of kiln, then anything mined.
export const HOTBAR = [BLOCK.KILN, BLOCK.VERDANT, BLOCK.LOAM, BLOCK.SLATE, BLOCK.CHALK];
export const START_STACK = 14;

export const BEST_KEY = 'upended-isles-best';

export const SKY = {
  horizon: 0x1a2338,
  fog: 0x141c2e,
  dust: 0x9fc4f0,
};
