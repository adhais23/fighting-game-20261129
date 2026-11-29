// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts this many seconds on the clock. */
export const ROUND_TIME = 60;

/** Round wins needed to take the match. */
export const WINS_TO_TAKE_MATCH = 2;

/** Super meter: 0..100. Special costs SPECIAL_COST. */
export const METER_MAX = 100;
export const SPECIAL_COST = 25;
export const METER_ON_HIT = 9;
export const METER_ON_BLOCK = 4;
export const METER_ON_TAKING_HIT = 5;

export const FIGHTER = {
  width: 64,
  height: 168,
  walkSpeed: 260,
  dashSpeed: 640,
  dashTime: 0.16,
  jumpVelocity: 880,
  gravity: 2400,
  maxHealth: 100,
};

/**
 * Every move: startup / active / recovery in frames at 60 fps, reach in pixels
 * from the fighter's front edge, damage, knockback, and how long the victim
 * freezes (hitstun). Reach and recovery are what make the moves distinct:
 * jab is short and quick, heavy is mid-range and slow, sweep is long and
 * knocks down, the ember/frost bolt flies the whole stage but costs meter.
 */
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 8, reach: 78, damage: 4, knockback: 90, hitstun: 0.22, chip: 0, knockdown: false, meter: 0 },
  heavy: { startup: 9, active: 4, recovery: 16, reach: 100, damage: 7, knockback: 190, hitstun: 0.34, chip: 1, knockdown: false, meter: 0 },
  sweep: { startup: 11, active: 4, recovery: 20, reach: 118, damage: 6, knockback: 150, hitstun: 0.3, chip: 1, knockdown: true, meter: 0 },
  special: { startup: 14, active: 2, recovery: 22, reach: 70, damage: 8, knockback: 220, hitstun: 0.4, chip: 2, knockdown: false, meter: SPECIAL_COST },
};

export const PROJECTILE = { speed: 620, radius: 16, damage: 8, knockback: 220, hitstun: 0.4, chip: 2, life: 2.2 };

/** Freeze frames (in seconds) after a hit lands, per move weight. */
export const HIT_STOP = { jab: 0.05, heavy: 0.09, sweep: 0.09, special: 0.11 };

/** The two original fighters. Kala fights with ember; Nara with frost. */
export const FIGHTERS = {
  kala: {
    id: 'kala',
    name: 'KALA',
    title: 'the Ember Brawler',
    main: '#ff6a2a',
    dark: '#c23c0e',
    light: '#ffb347',
    accent: '#ffd23f',
    skin: '#8a5a3b',
    cloth: '#3d1f16',
    band: '#ffd23f',
    projectile: '#ff8c2a',
  },
  nara: {
    id: 'nara',
    name: 'NARA',
    title: 'the Frost Duelist',
    main: '#2fb7d9',
    dark: '#0f6f8f',
    light: '#9be8ff',
    accent: '#d8f6ff',
    skin: '#c9a184',
    cloth: '#12283a',
    band: '#9be8ff',
    projectile: '#5fd4ff',
  },
};

export const STAGE = {
  skyTop: '#1c1033',
  skyMid: '#5b2a52',
  skyLow: '#c65a3c',
  sun: '#ffd9a0',
  far: '#3a2140',
  near: '#241430',
  roof: '#2e1f2b',
  roofTop: '#4a2f3d',
  lantern: '#ffca6a',
};
