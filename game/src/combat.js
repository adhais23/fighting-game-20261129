// The fight itself: fixed-step simulation of movement, attacks, hits,
// projectiles, rounds and the match clock. No drawing here, no randomness
// except the tiny spark scatter the renderer reads (seeded per shot).

import {
  FIELD, FIGHTER, HIT_STOP, METER_MAX, METER_ON_BLOCK, METER_ON_HIT,
  METER_ON_TAKING_HIT, MOVES, PROJECTILE, ROUND_TIME, STEP,
  WINS_TO_TAKE_MATCH,
} from './config.js';
import {
  attackHitbox, boxesOverlap, createFighter, frontX, hurtbox, isBusy,
  movePhase, resetFighter, STATE,
} from './fighters.js';

export const PHASE = {
  INTRO: 'intro', // "ROUND n" banner, fighters frozen
  FIGHT: 'fight',
  KO: 'ko', // slow-mo beat after the final blow
  ROUND_END: 'roundEnd', // winner banner, then next round or match end
  MATCH_END: 'matchEnd',
};

export function createMatch() {
  const f1 = createFighter(null, 0, 1); // defs filled in by startMatch
  const f2 = createFighter(null, 0, -1);
  return {
    fighters: [f1, f2],
    projectiles: [],
    sparks: [],
    shake: 0,
    hitStop: 0,
    slowmo: 0,
    timeScale: 1,
    round: 1,
    timer: ROUND_TIME,
    phase: PHASE.INTRO,
    phaseTime: 0,
    banner: '',
    bannerSub: '',
    winner: null, // index of the match winner, once decided
    roundWinner: null,
    clock: 0,
    events: [], // one-frame sound cues the loop reads: 'hit','block','ko','bell','special'
  };
}

/** Begin a match with the two chosen fighter definitions. */
export function startMatch(match, def1, def2) {
  match.fighters[0] = createFighter(def1, FIELD.width / 2 - 260, 1);
  match.fighters[1] = createFighter(def2, FIELD.width / 2 + 260, -1);
  match.projectiles.length = 0;
  match.sparks.length = 0;
  match.shake = 0;
  match.hitStop = 0;
  match.slowmo = 0;
  match.timeScale = 1;
  match.round = 1;
  match.timer = ROUND_TIME;
  match.phase = PHASE.INTRO;
  match.phaseTime = 0;
  match.banner = 'ROUND 1';
  match.bannerSub = 'First to 2 rounds';
  match.winner = null;
  match.roundWinner = null;
  match.clock = 0;
  match.events.length = 0;
}

function startRound(match) {
  const [f1, f2] = match.fighters;
  resetFighter(f1, FIELD.width / 2 - 260, 1);
  resetFighter(f2, FIELD.width / 2 + 260, -1);
  match.projectiles.length = 0;
  match.sparks.length = 0;
  match.timer = ROUND_TIME;
  match.phase = PHASE.INTRO;
  match.phaseTime = 0;
  match.banner = `ROUND ${match.round}`;
  match.bannerSub = match.round === 3 ? 'Final round' : 'First to 2 rounds';
  match.roundWinner = null;
}

function addSpark(match, x, y, color, big) {
  match.sparks.push({ x, y, color, life: big ? 0.28 : 0.16, max: big ? 0.28 : 0.16, big });
}

function gainMeter(f, amount) {
  f.meter = Math.min(METER_MAX, f.meter + amount);
}

function applyHit(match, attacker, victim, moveKey, isProjectile) {
  const m = isProjectile ? PROJECTILE : MOVES[moveKey];
  const blocked = victim.state === STATE.BLOCK || (victim.state === STATE.CROUCH && victim.blocking);
  const chip = isProjectile ? m.chip : m.chip;
  if (blocked) {
    victim.health = Math.max(0, victim.health - chip);
    victim.state = STATE.BLOCKSTUN;
    victim.stateTime = 0.18;
    victim.vx = victim.facing * -60;
    gainMeter(victim, METER_ON_BLOCK);
    gainMeter(attacker, METER_ON_HIT / 2);
    addSpark(match, frontX(victim), victim.y + 110, '#9be8ff', false);
    match.events.push('block');
  } else {
    victim.health = Math.max(0, victim.health - m.damage);
    victim.state = STATE.HIT;
    victim.stateTime = 0;
    victim.hitStunTime = m.hitstun;
    victim.vx = victim.facing * -m.knockback;
    if (!isProjectile && MOVES[moveKey] && MOVES[moveKey].knockdown) {
      victim.state = STATE.DOWN;
      victim.stateTime = 0;
    }
    gainMeter(attacker, METER_ON_HIT);
    gainMeter(victim, METER_ON_TAKING_HIT);
    addSpark(match, frontX(victim), victim.y + 110, attacker.def.accent, true);
    match.shake = Math.max(match.shake, isProjectile ? 6 : 9);
    match.events.push('hit');
  }
  match.hitStop = Math.max(match.hitStop, HIT_STOP[moveKey] ?? 0.08);
  if (victim.health <= 0) endRound(match, attacker);
}

function endRound(match, winnerFighter) {
  const [f1, f2] = match.fighters;
  const winnerIndex = winnerFighter === f1 ? 0 : 1;
  const loser = match.fighters[1 - winnerIndex];
  winnerFighter.wins += 1;
  match.roundWinner = winnerIndex;
  loser.state = STATE.KO;
  loser.stateTime = 0;
  loser.vx = loser.facing * -260;
  winnerFighter.state = STATE.WIN;
  winnerFighter.stateTime = 0;
  match.phase = PHASE.KO;
  match.phaseTime = 0;
  match.slowmo = 0.9;
  match.banner = 'K.O.!';
  match.bannerSub = `${winnerFighter.def.name} takes round ${match.round}`;
  match.events.push('ko');
}

function endRoundTimeout(match) {
  const [f1, f2] = match.fighters;
  if (f1.health === f2.health) {
    // A draw: replay the round, nobody scores.
    match.banner = 'DRAW';
    match.bannerSub = 'Round replayed';
    match.phase = PHASE.ROUND_END;
    match.phaseTime = 0;
    match.roundWinner = -1;
    return;
  }
  endRound(match, f1.health > f2.health ? f1 : f2);
}

function tryAttack(f, moveKey, match) {
  if (isBusy(f) || f.state === STATE.JUMP) return;
  if (moveKey === 'special') {
    if (f.meter < MOVES.special.meter) return;
    f.meter -= MOVES.special.meter;
  }
  f.state = STATE.ATTACK;
  f.stateTime = 0;
  f.move = moveKey;
  f.moveFrame = 0;
  f.moveHitDone = false;
  f.projectileSpawned = false;
  f.vx = 0;
  if (moveKey === 'special') match.events.push('special');
}

/** One fixed step of the match. `inputs` is [p1, p2] player-input objects. */
export function stepMatch(match, inputs) {
  match.clock += STEP;
  match.events.length = 0;

  if (match.hitStop > 0) {
    match.hitStop -= STEP;
    return;
  }
  if (match.slowmo > 0) {
    match.slowmo -= STEP;
    match.timeScale = 0.3;
  } else {
    match.timeScale = 1;
  }
  const dt = STEP * match.timeScale;

  match.phaseTime += dt;
  match.shake = Math.max(0, match.shake - dt * 30);
  for (const s of match.sparks) s.life -= dt;
  match.sparks = match.sparks.filter((s) => s.life > 0);

  if (match.phase === PHASE.INTRO) {
    if (match.phaseTime >= 1.6) {
      match.phase = PHASE.FIGHT;
      match.phaseTime = 0;
      match.banner = 'FIGHT!';
      match.bannerSub = '';
      match.events.push('bell');
    }
    return;
  }
  if (match.phase === PHASE.KO) {
    if (match.phaseTime >= 1.5) {
      match.phase = PHASE.ROUND_END;
      match.phaseTime = 0;
    }
    updateFighterPhysics(match.fighters[0], dt);
    updateFighterPhysics(match.fighters[1], dt);
    return;
  }
  if (match.phase === PHASE.ROUND_END) {
    if (match.phaseTime < 1.6) return;
    const [f1, f2] = match.fighters;
    if (match.roundWinner === -1) {
      startRound(match);
      return;
    }
    if (f1.wins >= WINS_TO_TAKE_MATCH || f2.wins >= WINS_TO_TAKE_MATCH) {
      match.winner = f1.wins > f2.wins ? 0 : 1;
      match.phase = PHASE.MATCH_END;
      match.phaseTime = 0;
      match.banner = `${match.fighters[match.winner].def.name} WINS!`;
      match.bannerSub = 'Champion of the rooftop';
      return;
    }
    match.round += 1;
    startRound(match);
    return;
  }
  if (match.phase === PHASE.MATCH_END) return;

  // --- FIGHT phase ---
  match.timer -= dt;
  if (match.timer <= 0) {
    match.timer = 0;
    endRoundTimeout(match);
    return;
  }

  const [f1, f2] = match.fighters;
  // Fighters always face each other.
  f1.facing = f1.x < f2.x ? 1 : -1;
  f2.facing = f2.x < f1.x ? 1 : -1;

  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const input = inputs[i];
    updateFighter(match, f, input, dt);
  }

  // Resolve melee hits.
  for (let i = 0; i < 2; i += 1) {
    const attacker = match.fighters[i];
    const victim = match.fighters[1 - i];
    const box = attackHitbox(attacker);
    if (!box || attacker.moveHitDone) continue;
    if (boxesOverlap(box, hurtbox(victim))) {
      attacker.moveHitDone = true;
      applyHit(match, attacker, victim, attacker.move, false);
    }
  }

  // Projectiles.
  for (const p of match.projectiles) {
    p.x += p.dir * PROJECTILE.speed * dt;
    p.life -= dt;
    const victim = match.fighters[p.owner === 0 ? 1 : 0];
    if (p.life > 0 && boxesOverlap(
      { x: p.x - PROJECTILE.radius, y: p.y - PROJECTILE.radius, w: PROJECTILE.radius * 2, h: PROJECTILE.radius * 2 },
      hurtbox(victim),
    )) {
      p.life = 0;
      applyHit(match, match.fighters[p.owner], victim, 'special', true);
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < FIELD.width + 80);

  // Keep fighters inside the stage and apart.
  for (const f of match.fighters) {
    f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
  }
  const gap = f2.x - f1.x;
  if (Math.abs(gap) < FIGHTER.width * 0.9) {
    const push = (FIGHTER.width * 0.9 - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    f1.x -= dir * push;
    f2.x += dir * push;
  }
}

function updateFighter(match, f, input, dt) {
  f.stateTime += dt;
  const onGround = f.y <= 0;

  if (f.state === STATE.HIT || f.state === STATE.BLOCKSTUN) {
    if (f.stateTime >= (f.state === STATE.HIT ? f.hitStunTime ?? 0.22 : 0.18)) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.vx = 0;
    }
    updateFighterPhysics(f, dt);
    return;
  }
  if (f.state === STATE.DOWN) {
    if (f.stateTime >= 0.7) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.vx = 0;
    }
    updateFighterPhysics(f, dt);
    return;
  }
  if (f.state === STATE.ATTACK) {
    f.moveFrame += 1;
    const m = MOVES[f.move];
    const total = m.startup + m.active + m.recovery;
    if (f.move === 'special' && !f.projectileSpawned && f.moveFrame >= m.startup) {
      f.projectileSpawned = true;
      match.projectiles.push({
        x: frontX(f) + f.facing * 20,
        y: f.y + 96,
        dir: f.facing,
        life: PROJECTILE.life,
        owner: match.fighters[0] === f ? 0 : 1,
        color: f.def.projectile,
      });
    }
    if (f.moveFrame >= total) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.move = null;
    }
    updateFighterPhysics(f, dt);
    return;
  }

  // Free to act.
  f.blocking = input.block && onGround;
  f.crouching = input.block && onGround;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // Queued attacks, taken in order.
  while (input.pressed.length > 0) {
    const action = input.pressed.shift();
    if (action === 'dash' && onGround && f.dashTime <= 0) {
      f.dashTime = FIGHTER.dashTime;
      f.dashDir = dir !== 0 ? dir : f.facing;
      break;
    }
    if (action === 'jab' || action === 'heavy' || action === 'special') {
      const move = action === 'heavy' && f.crouching ? 'sweep' : action;
      tryAttack(f, move, match);
      break;
    }
  }
  if (f.state === STATE.ATTACK) {
    updateFighterPhysics(f, dt);
    return;
  }

  if (f.dashTime > 0) {
    f.dashTime -= dt;
    f.vx = f.dashDir * FIGHTER.dashSpeed;
  } else if (f.blocking) {
    f.vx = 0;
    f.state = STATE.BLOCK;
  } else if (!onGround) {
    f.state = STATE.JUMP;
    f.vx = dir * FIGHTER.walkSpeed * 0.8;
  } else if (input.jump && onGround) {
    f.vy = FIGHTER.jumpVelocity;
    f.y += 1;
    f.airborne = true;
    f.state = STATE.JUMP;
    f.vx = dir * FIGHTER.walkSpeed * 0.8;
  } else if (dir !== 0) {
    f.vx = dir * FIGHTER.walkSpeed;
    f.state = STATE.WALK;
    f.walkPhase += dt * 11;
  } else {
    f.vx = 0;
    f.state = f.crouching ? STATE.CROUCH : STATE.IDLE;
  }
  updateFighterPhysics(f, dt);
}

function updateFighterPhysics(f, dt) {
  if (f.y > 0 || f.vy > 0) {
    f.vy -= FIGHTER.gravity * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.airborne = false;
      if (f.state === STATE.JUMP) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
      }
    }
  }
  f.x += f.vx * dt;
  // Friction on the ground when knocked back.
  if (f.y <= 0 && (f.state === STATE.HIT || f.state === STATE.BLOCKSTUN || f.state === STATE.DOWN || f.state === STATE.KO)) {
    f.vx *= Math.max(0, 1 - dt * 6);
  }
}
