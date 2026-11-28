// The walker. One body, one gravity arrow that can be pointed either way: it falls toward the deep
// isle's ground or up onto the high isle's underside, jumps away from whichever surface holds it, and
// is lost if it crosses the void's edges. Collision is a plain swept-axis test against the voxels —
// small, fixed steps keep it honest.

import { PHYSICS, VOID } from './config.js';

export function createPlayer(world, spawn) {
  return {
    pos: { x: spawn.x, y: spawn.y, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: spawn.yaw ?? 0,
    pitch: spawn.pitch ?? -0.08,
    gravityUp: false,
    onGround: true,
    cooldown: 0,
    swing: 0,
    stepPhase: 0,
  };
}

export function spawnPoint(world) {
  const x = Math.floor(world.width / 2) + 0.5;
  const z = Math.floor(world.depth / 2) + 2.5;
  let y = 30;
  const surface = world.surfaceBelow(Math.floor(x), Math.floor(z), y);
  return { x, y: surface + 1 + PHYSICS.halfHeight + 0.001, z, yaw: 0.15, pitch: -0.05 };
}

function bodyBounds(player) {
  return {
    minX: player.pos.x - PHYSICS.halfWidth,
    maxX: player.pos.x + PHYSICS.halfWidth,
    minY: player.pos.y - PHYSICS.halfHeight,
    maxY: player.pos.y + PHYSICS.halfHeight,
    minZ: player.pos.z - PHYSICS.halfWidth,
    maxZ: player.pos.z + PHYSICS.halfWidth,
  };
}

export function playerCollides(world, player) {
  const b = bodyBounds(player);
  const x0 = Math.floor(b.minX);
  const x1 = Math.floor(b.maxX - 1e-6);
  const y0 = Math.floor(b.minY);
  const y1 = Math.floor(b.maxY - 1e-6);
  const z0 = Math.floor(b.minZ);
  const z1 = Math.floor(b.maxZ - 1e-6);
  for (let y = y0; y <= y1; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.isSolid(x, y, z)) return true;
      }
    }
  }
  return false;
}

/** Does a block-space cell overlap the walker's body? Used to refuse placing a block inside oneself. */
export function blockTouchesPlayer(player, x, y, z) {
  const b = bodyBounds(player);
  return (
    b.maxX > x && b.minX < x + 1 &&
    b.maxY > y && b.minY < y + 1 &&
    b.maxZ > z && b.minZ < z + 1
  );
}

export function flipGravity(player) {
  if (player.cooldown > 0) return false;
  player.gravityUp = !player.gravityUp;
  player.vel.y = player.gravityUp ? PHYSICS.jump * 0.72 : -PHYSICS.jump * 0.72;
  player.onGround = false;
  player.cooldown = 1.1;
  return true;
}

/**
 * Advance the walker by dt. `move` is the desired horizontal direction already rotated into the world
 * (x, z in [-1, 1]); jump is a press; sprint widens the stride.
 */
export function stepPlayer(world, player, dt, move, jump, sprint) {
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.swing = Math.max(0, player.swing - dt * 5);

  const speed = sprint ? PHYSICS.sprint : PHYSICS.walk;
  let wishX = move.x;
  let wishZ = move.z;
  const wishLength = Math.hypot(wishX, wishZ);
  if (wishLength > 1) {
    wishX /= wishLength;
    wishZ /= wishLength;
  }

  const blend = Math.min(1, PHYSICS.damp * dt);
  player.vel.x += (wishX * speed - player.vel.x) * blend;
  player.vel.z += (wishZ * speed - player.vel.z) * blend;

  if (jump && player.onGround) {
    player.vel.y = player.gravityUp ? -PHYSICS.jump : PHYSICS.jump;
    player.onGround = false;
  }

  const gravitySign = player.gravityUp ? 1 : -1;
  player.vel.y += gravitySign * PHYSICS.gravity * dt;
  player.vel.y = Math.max(-34, Math.min(34, player.vel.y));

  player.onGround = false;

  const moveAxis = (axis, amount, velocityKey) => {
    if (amount === 0) return false;
    player.pos[axis] += amount;
    if (playerCollides(world, player)) {
      player.pos[axis] -= amount;
      player.vel[velocityKey] = 0;
      return true;
    }
    return false;
  };

  moveAxis('x', player.vel.x * dt, 'x');
  moveAxis('z', player.vel.z * dt, 'z');
  const fallingSpeed = player.vel.y;
  const hitY = moveAxis('y', player.vel.y * dt, 'y');

  if (hitY) {
    // A surface counts as ground only when the body was moving toward it, not when a jump bumps a ceiling.
    const pressing = player.gravityUp ? fallingSpeed > 0 : fallingSpeed < 0;
    player.onGround = pressing;
    player.vel.y = 0;
  }

  const horizontalSpeed = Math.hypot(player.vel.x, player.vel.z);
  if (player.onGround && horizontalSpeed > 0.4) {
    player.stepPhase += dt * horizontalSpeed * 1.7;
  }

  if (player.pos.y < VOID.low || player.pos.y > VOID.high) return 'void';
  return null;
}
