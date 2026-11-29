// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// how-to-play, fight, paused and match over. Mouse buttons and Enter/Space
// work on every menu screen; the fight itself is keyboard only.
//
// ?shot=clash|exchange|special|ko stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP, FIGHTERS } from './config.js';
import { createMatch, PHASE, startMatch, stepMatch } from './combat.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN } from './render.js';
import { playEvent, sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const match = createMatch();
startMatch(match, FIGHTERS.kala, FIGHTERS.nara);

function announce(text) {
  status.textContent = text;
}

function runShot(name) {
  const scene = stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(scene.match, scene.screen, 1.7);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN.TITLE;
  let accumulator = 0;
  let last = performance.now();
  let startedAt = performance.now();

  function startFight() {
    unlockAudio();
    sfx.click();
    startMatch(match, FIGHTERS.kala, FIGHTERS.nara);
    screen = SCREEN.PLAY;
    announce('Round 1. Fight!');
  }

  function handleClicks() {
    for (const id of input.takeClicks()) {
      unlockAudio();
      if (screen === SCREEN.TITLE) {
        if (id === 'start' || id === '__anywhere__') startFight();
        else if (id === 'howto') {
          screen = SCREEN.SELECT;
          sfx.click();
        }
      } else if (screen === SCREEN.SELECT) {
        if (id === 'back') {
          screen = SCREEN.TITLE;
          sfx.click();
        }
      } else if (screen === SCREEN.PAUSED) {
        if (id === 'resume') {
          screen = SCREEN.PLAY;
          sfx.click();
        }
      } else if (screen === SCREEN.OVER) {
        if (id === 'rematch') startFight();
        else if (id === 'title') {
          screen = SCREEN.TITLE;
          sfx.click();
        }
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const t = (now - startedAt) / 1000;
    handleClicks();
    if (input.takePause()) {
      if (screen === SCREEN.PLAY) {
        screen = SCREEN.PAUSED;
        sfx.click();
      } else if (screen === SCREEN.PAUSED) {
        screen = SCREEN.PLAY;
        sfx.click();
      }
    }
    if (input.takeConfirm()) {
      unlockAudio();
      if (screen === SCREEN.TITLE) startFight();
      else if (screen === SCREEN.SELECT) screen = SCREEN.TITLE;
      else if (screen === SCREEN.PAUSED) screen = SCREEN.PLAY;
      else if (screen === SCREEN.OVER) startFight();
    }

    if (screen === SCREEN.PLAY) {
      let elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
      last = now;
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        stepMatch(match, [input.p1, input.p2]);
        for (const e of match.events) playEvent(e);
      }
      if (match.phase === PHASE.MATCH_END) {
        screen = SCREEN.OVER;
        announce(`${match.fighters[match.winner].def.name} wins the match.`);
      }
    } else {
      last = now;
      accumulator = 0;
    }

    const buttons = renderer.draw(match, screen, t);
    input.registerButtons(buttons);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
