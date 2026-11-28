// The rules of the expedition: mine and place blocks, keep score of the two shard kinds, flip gravity,
// and decide when the run is won or lost. It holds no DOM and no three.js, so the screenshot stager can
// drive the same rules without a browser loop.

import {
  BEST_KEY,
  BLOCK,
  BLOCKS,
  FLIP,
  GOAL,
  HOTBAR,
  PHYSICS,
  START_STACK,
} from './config.js';
import { blockTouchesPlayer, createPlayer, flipGravity, spawnPoint, stepPlayer } from './player.js';
import { createWorld, raycastVoxel } from './world.js';

export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function freshInventory() {
  const inventory = {};
  for (const id of HOTBAR) inventory[id] = 0;
  inventory[BLOCK.KILN] = START_STACK;
  return inventory;
}

export function lookDirection(yaw, pitch) {
  const flat = Math.cos(pitch);
  return { x: -Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
}

export function createGame(seed) {
  const game = {
    world: null,
    player: null,
    target: null,
    slot: 0,
    inventory: freshInventory(),
    events: [],
    run: {
      seed,
      mode: MODE.TITLE,
      time: 0,
      glimmer: 0,
      ember: 0,
      message: '',
      messageTimer: 0,
      best: readBest(),
      breakTimer: 0,
      placeTimer: 0,
      won: false,
      lost: false,
    },
  };

  function reset(nextSeed = game.run.seed) {
    game.run.seed = nextSeed;
    game.world = createWorld(nextSeed);
    game.player = createPlayer(game.world, spawnPoint(game.world));
    game.slot = 0;
    game.inventory = freshInventory();
    game.target = null;
    game.events = [];
    const run = game.run;
    run.mode = MODE.TITLE;
    run.time = 0;
    run.glimmer = 0;
    run.ember = 0;
    run.message = '';
    run.messageTimer = 0;
    run.breakTimer = 0;
    run.placeTimer = 0;
    run.won = false;
    run.lost = false;
  }

  function say(message, seconds = 2.6) {
    game.run.message = message;
    game.run.messageTimer = seconds;
  }

  function eyePosition() {
    return {
      x: game.player.pos.x,
      y: game.player.pos.y + PHYSICS.eye,
      z: game.player.pos.z,
    };
  }

  function updateTarget() {
    const direction = lookDirection(game.player.yaw, game.player.pitch);
    game.target = raycastVoxel(game.world, eyePosition(), direction, PHYSICS.reach);
  }

  function remaining(type) {
    return game.world.shardSeeds
      .filter((shard) => shard.type === type && game.world.get(shard.x, shard.y, shard.z) === type)
      .map((shard) => ({ ...shard }));
  }

  function nearest(type) {
    const eye = eyePosition();
    let closest = null;
    for (const shard of remaining(type)) {
      const distance = Math.hypot(
        shard.x + 0.5 - eye.x,
        shard.y + 0.5 - eye.y,
        shard.z + 0.5 - eye.z,
      );
      if (closest === null || distance < closest.distance) {
        closest = { distance, above: shard.y + 0.5 > eye.y };
      }
    }
    return closest;
  }

  function complete() {
    const run = game.run;
    if (run.won) return false;
    run.mode = MODE.WON;
    run.won = true;
    if (run.best === 0 || run.time < run.best) {
      run.best = Math.floor(run.time);
      try {
        window.localStorage.setItem(BEST_KEY, String(run.best));
      } catch {
        // A blocked storage only costs the best time.
      }
    }
    game.events.push('win');
    return true;
  }

  function goalMet() {
    return game.run.glimmer >= GOAL.glimmer && game.run.ember >= GOAL.ember;
  }

  function mine() {
    if (game.run.mode !== MODE.PLAY || game.target === null) return false;
    const { x, y, z } = game.target;
    const id = game.world.get(x, y, z);
    if (id === BLOCK.AIR) return false;
    game.world.set(x, y, z, BLOCK.AIR);
    game.player.swing = 1;
    game.run.breakTimer = 0.22;
    const block = BLOCKS[id];
    if (block.shard) {
      if (id === BLOCK.GLIMMER) game.run.glimmer += 1;
      else game.run.ember += 1;
      game.events.push('shard');
      const left = GOAL.glimmer - game.run.glimmer + (GOAL.ember - game.run.ember);
      say(left > 0 ? `${block.name} shard recovered — ${left} to go` : `${block.name} shard recovered!`, 2.8);
      if (goalMet()) complete();
    } else {
      game.inventory[id] = (game.inventory[id] ?? 0) + 1;
      game.events.push('mined');
      say(`${block.name} collected`, 1.6);
    }
    game.target = null;
    return true;
  }

  function place() {
    if (game.run.mode !== MODE.PLAY || game.target === null) return false;
    const id = HOTBAR[game.slot];
    const block = BLOCKS[id];
    const x = game.target.x + game.target.normal.x;
    const y = game.target.y + game.target.normal.y;
    const z = game.target.z + game.target.normal.z;
    if (game.world.get(x, y, z) !== BLOCK.AIR) return false;
    if (blockTouchesPlayer(game.player, x, y, z)) {
      say('No room to build here', 1.4);
      return false;
    }
    if ((game.inventory[id] ?? 0) <= 0) {
      say(`Out of ${block.name}`, 1.4);
      return false;
    }
    game.world.set(x, y, z, id);
    game.inventory[id] -= 1;
    game.player.swing = 1;
    game.run.placeTimer = 0.18;
    game.events.push('placed');
    game.target = null;
    return true;
  }

  function flip() {
    if (game.run.mode !== MODE.PLAY) return false;
    if (game.player.cooldown > 0) return false;
    if (!flipGravity(game.player)) return false;
    game.events.push('flip');
    game.run.message = game.player.gravityUp
      ? 'Gravity reversed — the high isle pulls you up'
      : 'Gravity restored — the deep isle pulls you down';
    game.run.messageTimer = 2.2;
    return true;
  }

  function step(dt, frame) {
    const run = game.run;
    if (run.messageTimer > 0) run.messageTimer = Math.max(0, run.messageTimer - dt);
    if (run.mode !== MODE.PLAY) {
      game.target = null;
      return;
    }

    run.time += dt;
    run.breakTimer = Math.max(0, run.breakTimer - dt);

    // Holding every shard ends the run before the void can, even mid-fall.
    if (goalMet() && complete()) return;
    run.placeTimer = Math.max(0, run.placeTimer - dt);

    game.player.yaw -= frame.lookX * 0.0022;
    game.player.pitch = Math.max(-1.45, Math.min(1.45, game.player.pitch - frame.lookY * 0.0022));

    if (frame.slot >= 0) game.slot = frame.slot;
    if (frame.wheel !== 0) game.slot = (game.slot + frame.wheel + HOTBAR.length) % HOTBAR.length;

    if (frame.flip) flip();

    const sin = Math.sin(game.player.yaw);
    const cos = Math.cos(game.player.yaw);
    const move = {
      x: -sin * frame.move.forward + cos * frame.move.right,
      z: -cos * frame.move.forward - sin * frame.move.right,
    };

    const failure = stepPlayer(
      game.world,
      game.player,
      dt,
      move,
      frame.jump,
      frame.sprint,
    );
    if (failure === 'void') {
      run.mode = MODE.LOST;
      run.lost = true;
      game.events.push('lost');
      return;
    }

    updateTarget();

    if (frame.breakHeld && run.breakTimer <= 0) mine();
    if (frame.placeHeld && run.placeTimer <= 0) place();
  }

  function aimAt(x, y, z) {
    const eye = eyePosition();
    const dx = x - eye.x;
    const dy = y - eye.y;
    const dz = z - eye.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    game.player.yaw = Math.atan2(-dx, -dz);
    game.player.pitch = Math.max(-1.45, Math.min(1.45, Math.asin(dy / length)));
  }

  function begin() {
    reset(game.run.seed);
    game.run.mode = MODE.PLAY;
    updateTarget();
  }

  function resume() {
    if (game.run.mode === MODE.PAUSED) game.run.mode = MODE.PLAY;
  }

  function pause() {
    if (game.run.mode === MODE.PLAY) game.run.mode = MODE.PAUSED;
  }

  game.reset = reset;
  game.begin = begin;
  game.step = step;
  game.mine = mine;
  game.place = place;
  game.flip = flip;
  game.resume = resume;
  game.pause = pause;
  game.aimAt = aimAt;
  game.eyePosition = eyePosition;
  game.nearest = nearest;
  game.remaining = remaining;
  game.updateTarget = updateTarget;

  reset(seed);
  return game;
}

export { FLIP };
