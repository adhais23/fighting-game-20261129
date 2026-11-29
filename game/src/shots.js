// Deterministic screenshot scenes behind ?shot=clash|exchange|special|ko.
// Each scene builds the real match state and then poses it by hand — the
// same code path the live game uses, the same renderer — so the frame is
// exactly what a real fight looks like, and the same seed always gives the
// same frame. No randomness is used in any scene.

import { FIELD, FIGHTERS } from './config.js';
import { createMatch, PHASE, startMatch } from './combat.js';
import { STATE } from './fighters.js';
import { SCREEN } from './render.js';

/**
 * Stage the named scene and return the match plus the screen to draw over it.
 * Unknown names fall back to the mid-fight clash.
 */
export function stageShot(name) {
  const match = createMatch();
  startMatch(match, FIGHTERS.kala, FIGHTERS.nara);
  const [f1, f2] = match.fighters;
  // Skip the intro banner: the fight is already on.
  match.phase = PHASE.FIGHT;
  match.phaseTime = 99;
  match.banner = '';

  if (name === 'exchange') {
    // Close range, Kala's heavy kick landing on Nara: spark + hitstun.
    f1.x = FIELD.width / 2 - 40;
    f2.x = FIELD.width / 2 + 90;
    f1.facing = 1;
    f2.facing = -1;
    f1.state = STATE.ATTACK;
    f1.move = 'heavy';
    f1.moveFrame = 11; // inside the active window
    f1.stateTime = 0.18;
    f2.state = STATE.HIT;
    f2.stateTime = 0;
    f2.hitStunTime = 0.34;
    f1.health = 92;
    f2.health = 71;
    f1.meter = 46;
    f2.meter = 30;
    match.timer = 44;
    match.sparks.push({ x: f2.x - 40, y: 110, color: '#ffd23f', life: 0.28, max: 0.28, big: true });
    match.shake = 4;
    return { match, screen: SCREEN.PLAY };
  }

  if (name === 'special') {
    // Long range: Nara's frost bolt crossing the stage at Kala, who blocks.
    f1.x = FIELD.width / 2 - 320;
    f2.x = FIELD.width / 2 + 300;
    f1.facing = 1;
    f2.facing = -1;
    f2.state = STATE.ATTACK;
    f2.move = 'special';
    f2.moveFrame = 15;
    f2.stateTime = 0.25;
    f1.state = STATE.BLOCK;
    f1.blocking = true;
    f1.health = 64;
    f2.health = 88;
    f1.meter = 18;
    f2.meter = 12;
    match.timer = 31;
    match.projectiles.push({
      x: FIELD.width / 2 + 60,
      y: 96,
      dir: -1,
      life: 1.8,
      owner: 1,
      color: FIGHTERS.nara.projectile,
    });
    return { match, screen: SCREEN.PLAY };
  }

  if (name === 'ko') {
    // The round is over: Nara down, K.O. banner, Kala standing tall.
    f1.x = FIELD.width / 2 - 120;
    f2.x = FIELD.width / 2 + 130;
    f1.facing = 1;
    f2.facing = -1;
    f1.state = STATE.WIN;
    f1.stateTime = 0.4;
    f2.state = STATE.KO;
    f2.stateTime = 0.6;
    f1.health = 38;
    f2.health = 0;
    f1.meter = 74;
    f2.meter = 20;
    f1.wins = 1;
    f2.wins = 0;
    match.timer = 12;
    match.phase = PHASE.KO;
    match.phaseTime = 0.4;
    match.banner = 'K.O.!';
    match.bannerSub = 'KALA takes round 1';
    match.roundWinner = 0;
    match.sparks.push({ x: f2.x - 30, y: 90, color: '#ffd23f', life: 0.2, max: 0.28, big: true });
    return { match, screen: SCREEN.PLAY };
  }

  // Default: 'clash' — mid-fight, both fighters closing in, a projectile in flight.
  f1.x = FIELD.width / 2 - 200;
  f2.x = FIELD.width / 2 + 190;
  f1.facing = 1;
  f2.facing = -1;
  f1.state = STATE.WALK;
  f1.walkPhase = 1.2;
  f2.state = STATE.ATTACK;
  f2.move = 'special';
  f2.moveFrame = 15;
  f2.stateTime = 0.25;
  f1.health = 100;
  f2.health = 100;
  f1.meter = 55;
  f2.meter = 31;
  match.timer = 52;
  match.projectiles.push({
    x: FIELD.width / 2 + 40,
    y: 96,
    dir: -1,
    life: 1.9,
    owner: 1,
    color: FIGHTERS.nara.projectile,
  });
  return { match, screen: SCREEN.PLAY };
}
