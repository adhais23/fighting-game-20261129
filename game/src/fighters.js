// Fighter state: two original fighters, one data shape each. A fighter is a
// small state machine — idle, walk, jump, crouch, block, attack (with the
// move's frame counters), hitstun, blockstun, down, ko, win — plus position,
// velocity, health, meter and round wins. All drawing reads this state.

import { FIGHTER, MOVES } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  DOWN: 'down',
  KO: 'ko',
  WIN: 'win',
};

export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // height above the ground; 0 = standing on it
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    state: STATE.IDLE,
    stateTime: 0,
    walkPhase: 0,
    health: FIGHTER.maxHealth,
    meter: 0,
    wins: 0,
    // Current attack, when state is ATTACK.
    move: null, // key of MOVES
    moveFrame: 0,
    moveHitDone: false,
    projectileSpawned: false,
    dashTime: 0,
    dashDir: 0,
    airborne: false,
    blocking: false,
    crouching: false,
  };
}

/** Put a fighter back at its start spot for a new round, keeping round wins. */
export function resetFighter(f, x, facing) {
  const wins = f.wins;
  const fresh = createFighter(f.def, x, facing);
  fresh.wins = wins;
  Object.assign(f, fresh);
}

export function isBusy(f) {
  return (
    f.state === STATE.ATTACK ||
    f.state === STATE.HIT ||
    f.state === STATE.BLOCKSTUN ||
    f.state === STATE.DOWN ||
    f.state === STATE.KO
  );
}

/** The move's frame window: startup frames, then active, then recovery. */
export function movePhase(f) {
  if (!f.move) return null;
  const m = MOVES[f.move];
  if (f.moveFrame < m.startup) return 'startup';
  if (f.moveFrame < m.startup + m.active) return 'active';
  return 'recovery';
}

/** Front edge of the fighter's body, in world x. */
export function frontX(f) {
  return f.x + f.facing * (FIGHTER.width / 2);
}

/** Hurtbox: the body the opponent's attacks must overlap. */
export function hurtbox(f) {
  const h = f.state === STATE.CROUCH || f.state === STATE.DOWN ? FIGHTER.height * 0.62 : FIGHTER.height;
  const w = FIGHTER.width;
  return { x: f.x - w / 2, y: f.y, w, h };
}

/** Attack hitbox while the move is in its active frames, else null. */
export function attackHitbox(f) {
  if (f.state !== STATE.ATTACK || !f.move) return null;
  if (movePhase(f) !== 'active') return null;
  const m = MOVES[f.move];
  const front = frontX(f);
  const y = f.move === 'sweep' ? f.y + 8 : f.y + 74;
  const h = f.move === 'sweep' ? 30 : 34;
  return {
    x: f.facing === 1 ? front : front - m.reach,
    y,
    w: m.reach,
    h,
    move: f.move,
  };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
