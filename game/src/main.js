// Boot and the only loop. The title, the expedition, the pause and both endings live here: compare a
// frame's keys to the state, advance the rules in fixed steps, play the sounds the rules asked for, and
// paint the HUD and the scene once. ?seed= picks the world; ?shot= stages a screenshot scene.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE } from './game.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createRenderer } from './renderer.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas);
const hud = createHud();
const input = createInput(canvas);
const audio = createAudio();

window.__game = game;

function playSounds() {
  for (const event of game.events) {
    if (event === 'mined') audio.mined();
    else if (event === 'placed') audio.placed();
    else if (event === 'flip') audio.flip();
    else if (event === 'shard') audio.shard();
    else if (event === 'win') audio.win();
    else if (event === 'lost') audio.lost();
  }
  game.events.length = 0;
}

if (shot) {
  stageShot(shot, game);
  let painted = 0;
  function paintShot() {
    renderer.draw(game, { dt: 0, orbit: 0.58 });
    hud.update(game, true);
    painted += 1;
    if (painted < 10) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  canvas.addEventListener('mousedown', () => audio.unlock());

  let best = game.run.best;
  let accumulator = 0;
  let last = performance.now();
  let modeChangedAt = performance.now();
  let wasLocked = false;

  function changeMode() {
    modeChangedAt = performance.now();
    if (game.run.mode !== MODE.PLAY) input.release();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const frameInput = input.takeFrame();
    const mode = game.run.mode;

    if (frameInput.confirm) {
      audio.unlock();
      if (mode === MODE.TITLE || mode === MODE.WON || mode === MODE.LOST) {
        game.begin();
        accumulator = 0;
        changeMode();
      } else if (mode === MODE.PAUSED) {
        game.resume();
        changeMode();
      }
    }

    if (frameInput.restart && mode !== MODE.TITLE && mode !== MODE.PAUSED) {
      game.begin();
      accumulator = 0;
      changeMode();
    }

    if (frameInput.pause && now - modeChangedAt > 220) {
      if (game.run.mode === MODE.PLAY) {
        game.pause();
        changeMode();
      } else if (game.run.mode === MODE.PAUSED) {
        game.resume();
        changeMode();
      }
    }

    accumulator += delta;
    let firstStep = true;
    while (accumulator >= STEP && game.run.mode === MODE.PLAY) {
      const stepInput = firstStep
        ? frameInput
        : { ...frameInput, lookX: 0, lookY: 0, slot: -1, wheel: 0, flip: false, breakHeld: false, placeHeld: false };
      game.step(STEP, stepInput);
      accumulator -= STEP;
      firstStep = false;
      if (game.run.mode !== MODE.PLAY) {
        accumulator = 0;
        changeMode();
      }
    }
    if (accumulator > STEP * 8) accumulator = 0;

    const locked = input.isLocked();
    if (wasLocked && !locked && game.run.mode === MODE.PLAY && now - modeChangedAt > 220) {
      game.pause();
      changeMode();
    }
    wasLocked = locked;

    playSounds();
    if (game.run.best !== best) best = game.run.best;

    hud.update(game, locked);
    renderer.draw(game, { dt: delta, orbit: 0.58 });
  }

  requestAnimationFrame(frame);
}
