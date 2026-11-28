// The page's own layer: title card, shard tally, timer, gravity badge, flip charge, crosshair target,
// hotbar, messages and the end screens. It reads the game and paints once a frame; it never changes it.

import { BLOCK, BLOCKS, FLIP, GOAL, HOTBAR, PHYSICS } from './config.js';
import { MODE } from './game.js';

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  const minutes = String(Math.floor(whole / 60)).padStart(2, '0');
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

export function createHud() {
  const element = (id) => document.getElementById(id);
  const title = element('title');
  const pause = element('pause');
  const end = element('end');
  const hud = element('hud');
  const shardTotal = element('shard-total');
  const glimmerCount = element('glimmer-count');
  const emberCount = element('ember-count');
  const timer = element('timer');
  const gravity = element('gravity');
  const gravityLabel = element('gravity-label');
  const flipFill = element('flip-fill');
  const targetName = element('target-name');
  const toast = element('toast');
  const hint = element('hint');
  const capture = element('capture');
  const voidWarning = element('void-warning');
  const hotbar = element('hotbar');
  const endHeading = element('end-heading');
  const endCopy = element('end-copy');
  const endStats = element('end-stats');
  const endPrompt = element('end-prompt');
  const bestLine = element('best-line');

  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <kbd>${index + 1}</kbd>
      <i class="swatch"></i>
      <span class="slot-name">${BLOCKS[id].name}</span>
      <b class="slot-count">0</b>`;
    slot.querySelector('.swatch').style.background = `#${BLOCKS[id].color.toString(16).padStart(6, '0')}`;
    hotbar.appendChild(slot);
    return { root: slot, count: slot.querySelector('.slot-count') };
  });

  function setVisible(node, visible) {
    node.classList.toggle('hidden', !visible);
  }

  function ceilingWithin(game, distance) {
    const x = Math.floor(game.player.pos.x);
    const z = Math.floor(game.player.pos.z);
    const start = Math.floor(game.player.pos.y + PHYSICS.halfHeight);
    for (let y = start; y < start + distance; y += 1) if (game.world.isSolid(x, y, z)) return true;
    return false;
  }

  function floorWithin(game, distance) {
    const x = Math.floor(game.player.pos.x);
    const z = Math.floor(game.player.pos.z);
    const start = Math.floor(game.player.pos.y - PHYSICS.halfHeight);
    for (let y = start; y > start - distance; y -= 1) if (game.world.isSolid(x, y, z)) return true;
    return false;
  }

  function update(game, inputLocked) {
    const run = game.run;
    setVisible(title, run.mode === MODE.TITLE);
    setVisible(hud, run.mode === MODE.PLAY || run.mode === MODE.PAUSED);
    setVisible(pause, run.mode === MODE.PAUSED);
    setVisible(end, run.mode === MODE.WON || run.mode === MODE.LOST);

    if (run.mode === MODE.TITLE) {
      if (bestLine) {
        bestLine.textContent =
          run.best > 0 ? `Best expedition so far: ${formatTime(run.best)}` : 'No expedition logged yet';
      }
      return;
    }

    const total = run.glimmer + run.ember;
    shardTotal.textContent = String(total);
    glimmerCount.textContent = String(Math.min(run.glimmer, GOAL.glimmer));
    emberCount.textContent = String(Math.min(run.ember, GOAL.ember));
    timer.textContent = formatTime(run.time);

    const up = game.player.gravityUp;
    gravity.classList.toggle('up', up);
    gravity.classList.toggle('down', !up);
    gravity.querySelector('.arrow').textContent = up ? '▲' : '▼';
    gravityLabel.textContent = up ? 'GRAVITY UP' : 'GRAVITY DOWN';
    flipFill.style.transform = `scaleX(${1 - Math.min(1, game.player.cooldown / FLIP.cooldown)})`;

    const blockId = game.target ? game.world.get(game.target.x, game.target.y, game.target.z) : BLOCK.AIR;
    targetName.textContent = blockId === BLOCK.AIR ? '' : BLOCKS[blockId].name;
    targetName.classList.toggle('shard-target', blockId === BLOCK.GLIMMER || blockId === BLOCK.EMBER);

    HOTBAR.forEach((_, index) => {
      slots[index].root.classList.toggle('selected', index === game.slot);
      slots[index].count.textContent = String(game.inventory[HOTBAR[index]] ?? 0);
    });

    const glimmerLeft = GOAL.glimmer - run.glimmer;
    const emberLeft = GOAL.ember - run.ember;
    if (glimmerLeft > 0 || emberLeft > 0) {
      const parts = [];
      if (glimmerLeft > 0) {
        const near = game.nearest(BLOCK.GLIMMER);
        parts.push(`Glimmer ${near ? `${Math.max(1, Math.round(near.distance))}m ${near.above ? 'above' : 'below'}` : 'lost'}`);
      }
      if (emberLeft > 0) {
        const near = game.nearest(BLOCK.EMBER);
        parts.push(`Ember ${near ? `${Math.max(1, Math.round(near.distance))}m ${near.above ? 'above' : 'below'}` : 'lost'}`);
      }
      hint.textContent = parts.join('   ·   ');
    } else {
      hint.textContent = 'Both skies stripped — head for the light';
    }

    const showsToast = run.messageTimer > 0 && run.message !== '';
    toast.textContent = showsToast ? run.message : '';
    toast.classList.toggle('shown', showsToast);

    capture.classList.toggle('shown', run.mode === MODE.PLAY && !inputLocked);

    const cryingUp = up && !game.player.onGround && game.player.pos.y > 32;
    const cryingDown = !up && !game.player.onGround;
    const strandedUp = up && !game.player.onGround && !ceilingWithin(game, 26) && game.player.pos.y > 25;
    const strandedDown = cryingDown && !floorWithin(game, 26) && game.player.pos.y < 35;
    voidWarning.classList.toggle('shown', strandedUp || strandedDown);
    voidWarning.textContent = strandedUp ? 'NO CEILING — FLIP BACK' : 'NO GROUND — FLIP BACK';

    if (run.mode === MODE.WON || run.mode === MODE.LOST) {
      end.classList.toggle('lost', run.mode === MODE.LOST);
      endHeading.textContent = run.mode === MODE.WON ? 'BOTH SKIES STRIPPED' : 'THE VOID TOOK YOU';
      endCopy.textContent =
        run.mode === MODE.WON
          ? 'Glimmer and Ember, gathered from either side of the world. The isles let you go.'
          : 'You missed the far isle and fell past the edge of everything. The isles keep their shards.';
      endStats.innerHTML = `
        <span><b>${run.glimmer + run.ember}</b> shards</span>
        <span><b>${formatTime(run.time)}</b> elapsed</span>
        <span><b>${run.best > 0 ? formatTime(run.best) : '—'}</b> best</span>`;
      endPrompt.innerHTML = 'Press <kbd>Enter</kbd> to dive again';
      voidWarning.classList.remove('shown');
    }
  }

  return { update };
}
