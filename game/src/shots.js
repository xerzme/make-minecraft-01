// The scenes behind ?shot=title|build|flip|glimmer. Each one starts from the same seed, then poses the
// walker and edits the real world with the game's own blocks and rules, so a screenshot shows the game
// rather than a mock-up. Poses are chosen by checking the view they actually give.

import { BLOCK, HIGH, PHYSICS } from './config.js';
import { lookDirection, MODE } from './game.js';
import { raycastVoxel } from './world.js';

const SEED = 7;

function surfaceTop(world, x, z) {
  return world.surfaceBelow(Math.floor(x), Math.floor(z), 32);
}

/** Lowest solid block above the middle of the world, the high isle's walkable underside. */
function ceilingAt(world, x, z) {
  for (let y = 36; y < world.height; y += 1) {
    if (world.isSolid(Math.floor(x), y, Math.floor(z))) return y;
  }
  return -1;
}

function setPlayer(game, pos, yaw, pitch, gravityUp) {
  game.player.pos = { ...pos };
  game.player.vel = { x: 0, y: 0, z: 0 };
  game.player.yaw = yaw;
  game.player.pitch = pitch;
  game.player.gravityUp = gravityUp;
  game.player.onGround = !gravityUp ? true : true;
  game.player.cooldown = 0;
  game.run.mode = MODE.PLAY;
}

function poseOnDeep(game, x, z, yaw, pitch) {
  const world = game.world;
  const top = surfaceTop(world, x, z);
  setPlayer(
    game,
    { x: Math.floor(x) + 0.5, y: top + 1 + PHYSICS.halfHeight + 0.002, z: Math.floor(z) + 0.5 },
    yaw,
    pitch,
    false,
  );
}

function poseOnHigh(game, x, z, yaw, pitch) {
  const world = game.world;
  const underside = ceilingAt(world, x, z);
  if (underside < 0) return false;
  setPlayer(
    game,
    { x: Math.floor(x) + 0.5, y: underside - PHYSICS.halfHeight - 0.002, z: Math.floor(z) + 0.5 },
    yaw,
    pitch,
    true,
  );
  return true;
}

function eyeOf(game) {
  return {
    x: game.player.pos.x,
    y: game.player.pos.y + PHYSICS.eye,
    z: game.player.pos.z,
  };
}

function shardsOf(game, type) {
  return game.world.shardSeeds.filter(
    (shard) => shard.type === type && game.world.get(shard.x, shard.y, shard.z) === type,
  );
}

function stageTitle(game) {
  game.run.mode = MODE.TITLE;
  game.run.best = 0;
  game.run.message = '';
}

function stageBuild(game) {
  const world = game.world;
  const x = 24;
  const z = 34;
  poseOnDeep(game, x, z, 0.02, -0.07);

  const base = surfaceTop(world, x, z - 5) + 1;
  // A kiln gate on the ground five steps ahead: two pillars, a lintel, a doorway.
  for (const dx of [-1, 0, 1]) world.set(x + dx, base + 2, z - 5, BLOCK.KILN);
  for (const dx of [-1, 1]) {
    for (let dy = 0; dy < 2; dy += 1) world.set(x + dx, base + dy, z - 5, BLOCK.KILN);
  }
  // A kiln block waiting beside the path, and a shallow shaft with Ember in the wall.
  world.set(x - 2, base, z - 2, BLOCK.KILN);
  for (const dx of [-3, -2]) {
    world.set(x + dx, base - 1, z - 3, BLOCK.AIR);
    world.set(x + dx, base - 2, z - 3, BLOCK.AIR);
  }
  world.set(x - 2, base - 2, z - 3, BLOCK.EMBER);
  world.set(x - 3, base - 1, z - 4, BLOCK.AIR);
  world.set(x - 3, base - 2, z - 4, BLOCK.CHALK);

  game.inventory[BLOCK.KILN] = 9;
  game.inventory[BLOCK.VERDANT] = 6;
  game.inventory[BLOCK.LOAM] = 4;
  game.inventory[BLOCK.SLATE] = 3;
  game.inventory[BLOCK.CHALK] = 2;
  game.slot = 0;

  game.run.glimmer = 2;
  game.run.ember = 1;
  game.run.time = 96;
  game.run.message = 'Kiln gate placed — Ember glints in the shaft';
  game.run.messageTimer = 5;

  game.aimAt(x + 1.5, base + 1.2, z - 4.5);
  game.updateTarget();
}

function stageFlip(game) {
  const world = game.world;
  // Stand on the high isle's underside, a few paces in from the rim, and look out and down: the
  // ceiling you walk on runs over the top of the frame, the deep isle hangs far below the rim.
  let best = null;
  for (let angle = 0; angle < Math.PI * 2; angle += 0.07) {
    const radius = 11.2;
    const x = HIGH.centerX + Math.cos(angle) * radius;
    const z = HIGH.centerZ + Math.sin(angle) * radius * 1.03;
    const underside = ceilingAt(world, x, z);
    if (underside < 0) continue;
    const eye = { x: x + 0.5, y: underside - PHYSICS.halfHeight + PHYSICS.eye - 0.002, z: z + 0.5 };
    const yaw = Math.atan2(-(x + 0.5 - HIGH.centerX), -(z + 0.5 - HIGH.centerZ));
    const over = raycastVoxel(world, eye, lookDirection(yaw, -0.48), 24);
    const below = raycastVoxel(world, eye, lookDirection(yaw, -1.15), 40);
    const seesDeep = below !== null && below.y < 32;
    if (over === null && seesDeep) {
      best = { x, z, yaw };
      break;
    }
  }
  if (best === null) {
    best = { x: 24, z: 31, yaw: 0.4 };
  }
  const underside = ceilingAt(world, best.x, best.z);
  poseOnHigh(game, best.x, best.z, best.yaw, -0.48);

  // A kiln ledge built behind the stance, and the next block in hand.
  const bx = Math.floor(best.x + Math.sin(best.yaw) * 2.2);
  const bz = Math.floor(best.z + Math.cos(best.yaw) * 2.2);
  const ledge = ceilingAt(world, bx, bz);
  if (ledge > 0) world.set(bx, ledge - 1, bz, BLOCK.KILN);

  game.inventory[BLOCK.KILN] = 12;
  game.run.glimmer = 3;
  game.run.ember = 2;
  game.run.time = 127;
  game.run.message = 'Gravity reversed — the high isle holds you over the drop';
  game.run.messageTimer = 5;
  game.updateTarget();
  void underside;
}

function stageGlimmer(game) {
  const world = game.world;
  const glimmer = shardsOf(game, BLOCK.GLIMMER);

  // Find a shard and a stance on the ceiling that actually sees it, preferring the open rim.
  let choice = null;
  for (const shard of glimmer) {
    const outward = Math.hypot(shard.x + 0.5 - HIGH.centerX, shard.z + 0.5 - HIGH.centerZ);
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      const distance = 4.2;
      const standX = Math.floor(shard.x + 0.5 + Math.cos(angle) * distance);
      const standZ = Math.floor(shard.z + 0.5 + Math.sin(angle) * distance);
      const underside = ceilingAt(world, standX, standZ);
      if (underside < 0 || Math.abs(underside - shard.y) > 1) continue;
      const eye = { x: standX + 0.5, y: underside - PHYSICS.halfHeight + PHYSICS.eye - 0.002, z: standZ + 0.5 };
      const dx = shard.x + 0.5 - eye.x;
      const dy = shard.y + 0.5 - eye.y;
      const dz = shard.z + 0.5 - eye.z;
      const length = Math.hypot(dx, dy, dz);
      const hit = raycastVoxel(world, eye, { x: dx / length, y: dy / length, z: dz / length }, 7);
      const clear = hit !== null && hit.x === shard.x && hit.y === shard.y && hit.z === shard.z;
      if (!clear) continue;
      const score = outward;
      if (choice === null || score > choice.score) {
        choice = { shard, standX, standZ, underside, eye, score };
      }
    }
  }

  if (choice === null) {
    stageBuild(game);
    return;
  }

  const { shard, standX, standZ, underside } = choice;
  const yaw = Math.atan2(-(shard.x + 0.5 - (standX + 0.5)), -(shard.z + 0.5 - (standZ + 0.5)));
  const pitch = Math.atan2(shard.y + 0.5 - (underside - PHYSICS.halfHeight + PHYSICS.eye), 4.2);
  poseOnHigh(game, standX, standZ, yaw, pitch);

  // A kiln walkway on the ceiling, built behind the stance so the seam stays in view.
  const awayX = Math.sign(standX - shard.x) || 1;
  const awayZ = Math.sign(standZ - shard.z) || 0;
  for (let i = 1; i <= 2; i += 1) {
    const wx = standX + awayX * i;
    const wz = standZ + awayZ * i;
    const ceiling = ceilingAt(world, wx, wz);
    if (ceiling > 0) world.set(wx, ceiling - 1, wz, BLOCK.KILN);
  }

  game.inventory[BLOCK.KILN] = 11;
  game.inventory[BLOCK.VERDANT] = 5;
  game.inventory[BLOCK.LOAM] = 2;
  game.inventory[BLOCK.SLATE] = 6;
  game.inventory[BLOCK.CHALK] = 1;
  game.slot = 0;

  game.run.glimmer = 4;
  game.run.ember = 3;
  game.run.time = 203;
  game.run.message = 'Glimmer seam ahead — one more for the high isle';
  game.run.messageTimer = 5;

  game.aimAt(shard.x + 0.5, shard.y + 0.5, shard.z + 0.5);
  game.updateTarget();
}

export function stageShot(name, game) {
  game.reset(SEED);
  game.run.best = 0;
  game.run.mode = MODE.TITLE;

  if (name === 'title') {
    stageTitle(game);
    return;
  }
  if (name === 'flip') stageFlip(game);
  else if (name === 'glimmer') stageGlimmer(game);
  else stageBuild(game);
}
