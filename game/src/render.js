// All drawing: the lantern rooftop at dusk, two procedural fighters, the HUD
// (health, meter, timer, round pips), hit sparks, projectiles, banners and
// the title / pause / winner screens. Nothing here loads an image or a font
// from the network; every shape is canvas geometry.

import { FIELD, FIGHTER, METER_MAX, STAGE } from './config.js';
import { movePhase, STATE } from './fighters.js';
import { PHASE } from './combat.js';

export const SCREEN = {
  TITLE: 'title',
  SELECT: 'select',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
};

const GROUND_Y = FIELD.groundY;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** The rooftop stage: dusk sky, low sun, skyline, lanterns, roof tiles. */
function drawStage(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.45, STAGE.skyMid);
  sky.addColorStop(0.8, STAGE.skyLow);
  sky.addColorStop(1, '#8a4a34');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, GROUND_Y + 4);

  // Low sun and its glow.
  const glow = ctx.createRadialGradient(960, 470, 10, 960, 470, 260);
  glow.addColorStop(0, 'rgba(255,217,160,0.9)');
  glow.addColorStop(1, 'rgba(255,217,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(640, 180, 640, 580);
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath();
  ctx.arc(960, 470, 52, 0, Math.PI * 2);
  ctx.fill();

  // Far skyline, then a nearer row of rooftops.
  ctx.fillStyle = STAGE.far;
  const far = [[0, 380, 120, 240], [110, 420, 90, 200], [200, 360, 150, 260], [360, 430, 100, 190], [470, 390, 130, 230], [610, 440, 90, 180], [700, 380, 140, 240], [850, 430, 110, 190], [1080, 400, 120, 220], [1190, 440, 90, 180]];
  for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = STAGE.near;
  const near = [[0, 500, 200, 130], [230, 520, 160, 110], [420, 490, 220, 140], [680, 520, 180, 110], [900, 500, 200, 130], [1130, 530, 150, 100]];
  for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
  // Tiny lit windows in the near row.
  ctx.fillStyle = 'rgba(255,202,106,0.85)';
  for (let i = 0; i < 26; i += 1) {
    const wx = 20 + ((i * 173) % 1240);
    const wy = 505 + ((i * 47) % 70);
    ctx.fillRect(wx, wy, 7, 10);
  }

  // Roof floor with tiles and a centre mat.
  ctx.fillStyle = STAGE.roofTop;
  ctx.fillRect(0, GROUND_Y, FIELD.width, FIELD.height - GROUND_Y);
  ctx.fillStyle = STAGE.roof;
  ctx.fillRect(0, GROUND_Y + 10, FIELD.width, FIELD.height - GROUND_Y - 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < FIELD.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 10);
    ctx.lineTo(x - 20, FIELD.height);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a2f3d';
  ctx.fillRect(440, GROUND_Y + 26, 400, 58);
  ctx.strokeStyle = '#c65a3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(440, GROUND_Y + 26, 400, 58);

  // Paper lanterns swaying gently on strings, both sides.
  for (const lx of [90, 1190]) {
    const sway = Math.sin(t * 0.9 + lx) * 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx + sway, 150);
    ctx.stroke();
    const lg = ctx.createRadialGradient(lx + sway, 190, 4, lx + sway, 190, 90);
    lg.addColorStop(0, 'rgba(255,202,106,0.55)');
    lg.addColorStop(1, 'rgba(255,202,106,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lx + sway - 90, 100, 180, 180);
    ctx.fillStyle = STAGE.lantern;
    ctx.beginPath();
    ctx.ellipse(lx + sway, 190, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a33c1e';
    ctx.fillRect(lx + sway - 26, 182, 52, 5);
    ctx.fillRect(lx + sway - 26, 196, 52, 5);
  }
}

/** Pose joints for a fighter, from its state. Returns screen-space offsets. */
function pose(f) {
  const bob = f.state === STATE.IDLE ? Math.sin(f.stateTime * 4) * 2 : 0;
  const p = {
    hipY: -84 + bob,
    lean: 0,
    crouch: 0,
    armFront: { x: 26, y: -118 },
    armBack: { x: -20, y: -112 },
    legFront: { x: 20, y: 0 },
    legBack: { x: -18, y: 0 },
    headX: 0,
    headY: -152,
  };
  if (f.state === STATE.WALK) {
    const s = Math.sin(f.walkPhase);
    p.legFront.x = 20 + s * 16;
    p.legBack.x = -18 - s * 16;
    p.armFront.x = 26 - s * 6;
    p.armBack.x = -20 + s * 6;
  } else if (f.state === STATE.JUMP) {
    p.legFront = { x: 26, y: -34 };
    p.legBack = { x: -14, y: -22 };
    p.armFront = { x: 30, y: -128 };
    p.armBack = { x: -26, y: -126 };
  } else if (f.state === STATE.CROUCH || f.state === STATE.BLOCK) {
    p.crouch = 1;
    p.hipY = -56 + bob;
    p.headY = -108;
    p.legFront = { x: 34, y: 0 };
    p.legBack = { x: -30, y: 0 };
    p.armFront = { x: 30, y: -84 };
    p.armBack = { x: -24, y: -80 };
  }
  if (f.state === STATE.ATTACK && f.move) {
    const phase = movePhase(f);
    const m = f.move;
    const ext = phase === 'active' ? 1 : phase === 'startup' ? 0.35 : 0.5;
    if (m === 'jab') {
      p.armFront = { x: 26 + 52 * ext, y: -118 };
      p.lean = 6 * ext;
    } else if (m === 'heavy') {
      p.legFront = { x: 20 + 78 * ext, y: phase === 'active' ? -62 : -10 };
      p.armFront = { x: 30, y: -112 };
      p.lean = -8 * ext;
    } else if (m === 'sweep') {
      p.crouch = 1;
      p.hipY = -52;
      p.headY = -104;
      p.legFront = { x: 20 + 92 * ext, y: -6 };
      p.legBack = { x: -34, y: 0 };
      p.armFront = { x: 34, y: -80 };
    } else if (m === 'special') {
      p.armFront = { x: 26 + 34 * ext, y: -116 };
      p.armBack = { x: 24 + 30 * ext, y: -104 };
      p.lean = 8 * ext;
    }
  }
  if (f.state === STATE.HIT) {
    p.lean = -16;
    p.armFront = { x: 14, y: -132 };
    p.armBack = { x: -30, y: -130 };
    p.headX = -6;
  }
  if (f.state === STATE.WIN) {
    p.armFront = { x: 20, y: -168 };
    p.armBack = { x: -22, y: -120 };
  }
  return p;
}

function drawFighter(ctx, f, t) {
  const d = f.def;
  const p = pose(f);
  const groundScreenY = GROUND_Y - f.y;
  ctx.save();
  ctx.translate(f.x, groundScreenY);
  if (f.state === STATE.DOWN || f.state === STATE.KO) {
    // Lying flat on the roof, head toward the side they face.
    ctx.translate(0, -14);
    ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
    ctx.translate(0, 0);
  }
  ctx.scale(f.facing, 1);
  const crouchScale = p.crouch ? 0.72 : 1;
  ctx.scale(1, crouchScale);

  // Shadow on the roof.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const hipY = p.hipY;
  const shoulderY = hipY - 46;
  const headY = p.headY;
  const lean = p.lean;

  // Legs: hip to foot.
  limb(ctx, 0, hipY, p.legFront.x, p.legFront.y, 13, d.cloth);
  limb(ctx, 0, hipY, p.legBack.x, p.legBack.y, 13, d.dark);
  // Torso: a rounded, slightly leaning slab in the fighter's colour.
  ctx.save();
  ctx.translate(lean, 0);
  ctx.fillStyle = d.main;
  roundRect(ctx, -24, shoulderY, 48, hipY - shoulderY + 6, 12);
  ctx.fill();
  ctx.fillStyle = d.dark;
  ctx.fillRect(-24, shoulderY + 26, 48, 8);
  // Belt.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-24, hipY - 4, 48, 7);
  // Head: skin circle, hair, headband with tails.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(p.headX, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.cloth;
  ctx.beginPath();
  ctx.arc(p.headX, headY - 5, 17, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.band;
  ctx.fillRect(p.headX - 17, headY - 8, 34, 6);
  ctx.beginPath();
  ctx.moveTo(p.headX - 16, headY - 5);
  ctx.lineTo(p.headX - 34, headY + 6 + Math.sin(t * 3) * 3);
  ctx.lineTo(p.headX - 28, headY - 2);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(p.headX + 8, headY - 1, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Arms: shoulder to hand.
  limb(ctx, 6, shoulderY + 6, p.armFront.x, p.armFront.y, 11, d.skin);
  limb(ctx, -6, shoulderY + 6, p.armBack.x, p.armBack.y, 11, d.skin);
  // Gloves.
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(p.armFront.x, p.armFront.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.armBack.x, p.armBack.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Special charge glow at the hands.
  if (f.state === STATE.ATTACK && f.move === 'special' && movePhase(f) !== 'recovery') {
    const g = ctx.createRadialGradient(44, -112, 2, 44, -112, 34);
    g.addColorStop(0, d.projectile);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(44, -112, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  // Block shimmer.
  if (f.state === STATE.BLOCK || f.state === STATE.BLOCKSTUN) {
    ctx.strokeStyle = 'rgba(155,232,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(34, -100, 46, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectiles(ctx, match) {
  for (const p of match.projectiles) {
    const y = GROUND_Y - p.y;
    const g = ctx.createRadialGradient(p.x, y, 2, p.x, y, PROJECTILE_RADIUS(p));
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, y, PROJECTILE_RADIUS(p) * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, y, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function PROJECTILE_RADIUS() {
  return 16;
}

function drawSparks(ctx, match) {
  for (const s of match.sparks) {
    const k = s.life / s.max;
    const y = GROUND_Y - s.y;
    ctx.save();
    ctx.globalAlpha = Math.max(0, k);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.big ? 5 : 3;
    const r = (s.big ? 34 : 20) * (1.6 - k * 0.6);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + s.x * 0.01;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
      ctx.lineTo(s.x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, y, s.big ? 9 * k + 2 : 5 * k + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 5);
  ctx.fill();
  ctx.fillStyle = '#3a1620';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffe9a8');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Damage flash: the missing part stays briefly pale.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  if (flip) ctx.fillRect(x, y, w - fw, h);
  else ctx.fillRect(x + fw, y, w - fw, h);
}

function drawHUD(ctx, match) {
  const [f1, f2] = match.fighters;
  const barW = 480;
  const barY = 26;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = f1.def.light;
  ctx.fillText(`${f1.def.name} — ${f1.def.title}`, 40, barY - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = f2.def.light;
  ctx.fillText(`${f2.def.title} — ${f2.def.name}`, FIELD.width - 40, barY - 6);
  ctx.textAlign = 'left';
  // Health bars.
  healthBar(ctx, 40, barY, barW, 22, f1.health / 100, f1.def.main, false);
  healthBar(ctx, FIELD.width - 40 - barW, barY, barW, 22, f2.health / 100, f2.def.main, true);
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, FIELD.width / 2 - 44, barY - 8, 88, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(match.timer)), FIELD.width / 2, barY + 24);
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = f1.wins > i ? f1.def.accent : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 26, barY + 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f2.wins > i ? f2.def.accent : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(FIELD.width - 56 - i * 26, barY + 40, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meter bars.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('SUPER', 40, barY + 74);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(40, barY + 78, 240, 10);
  ctx.fillStyle = f1.meter >= 25 ? f1.def.accent : f1.def.main;
  ctx.fillRect(40, barY + 78, 240 * (f1.meter / METER_MAX), 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('SUPER', FIELD.width - 40, barY + 74);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(FIELD.width - 280, barY + 78, 240, 10);
  ctx.fillStyle = f2.meter >= 25 ? f2.def.accent : f2.def.main;
  ctx.fillRect(FIELD.width - 280 + 240 * (1 - f2.meter / METER_MAX), barY + 78, 240 * (f2.meter / METER_MAX), 10);
  ctx.textAlign = 'left';
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${match.round}`, FIELD.width / 2, barY + 74);
  ctx.textAlign = 'left';
}

function banner(ctx, text, sub, big) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,6,18,0.45)';
  ctx.fillRect(0, 240, FIELD.width, 150);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `900 ${big ? 96 : 72}px system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(255,106,42,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText(text, FIELD.width / 2, 330);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(sub, FIELD.width / 2, 368);
  }
  ctx.restore();
}

function drawTitle(ctx, t, buttons) {
  ctx.fillStyle = 'rgba(12,6,24,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  const bob = Math.sin(t * 1.6) * 6;
  ctx.fillStyle = '#ff6a2a';
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,106,42,0.9)';
  ctx.shadowBlur = 36;
  ctx.fillText('EMBER', FIELD.width / 2, 220 + bob);
  ctx.fillStyle = '#2fb7d9';
  ctx.shadowColor = 'rgba(47,183,217,0.9)';
  ctx.fillText('CLASH', FIELD.width / 2, 330 + bob);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Two players. One rooftop. No mercy.', FIELD.width / 2, 388);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Best of 3 rounds · 60-second clock · Super meter fills as you fight', FIELD.width / 2, 424);

  const bw = 300;
  const bh = 58;
  const bx = FIELD.width / 2 - bw / 2;
  const by = 470;
  ctx.fillStyle = '#ff6a2a';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('START FIGHT', FIELD.width / 2, by + 38);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, bx, by + bh + 16, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText('HOW TO PLAY', FIELD.width / 2, by + bh + 16 + 38);
  buttons.push({ x: bx, y: by, w: bw, h: bh, id: 'start' });
  buttons.push({ x: bx, y: by + bh + 16, w: bw, h: bh, id: 'howto' });
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P1: WASD move · F punch · G kick · H special · S block · E dash', FIELD.width / 2, 640);
  ctx.fillText('P2: Arrows move · J punch · K kick · L special · ↓ block · ; dash', FIELD.width / 2, 666);
  ctx.textAlign = 'left';
}

function drawHowTo(ctx, buttons) {
  ctx.fillStyle = 'rgba(12,6,24,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', FIELD.width / 2, 110);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const rows = [
    ['Move / Jump / Crouch-block', 'P1: A D · W · S        P2: ← → · ↑ · ↓'],
    ['Jab — fast, short reach', 'P1: F        P2: J'],
    ['Heavy kick — mid reach, slow', 'P1: G        P2: K'],
    ['Sweep — long reach, knocks down (hold block + kick)', 'P1: S + G        P2: ↓ + K'],
    ['Special bolt — full-stage range, costs 25 meter', 'P1: H        P2: L'],
    ['Dash — quick step through', 'P1: E        P2: ;'],
    ['Block — hold to stop most damage (chip damage only)', 'P1: S        P2: ↓'],
    ['Win the round: empty the other health bar, or lead when the clock ends.', ''],
    ['First to 2 rounds takes the match. P or Esc pauses.', ''],
  ];
  let y = 168;
  for (const [a, b] of rows) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(a, FIELD.width / 2, y);
    if (b) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(b, FIELD.width / 2, y + 26);
      y += 52;
    } else {
      y += 34;
    }
  }
  const bw = 300;
  const bh = 58;
  const bx = FIELD.width / 2 - bw / 2;
  const by = 620;
  ctx.fillStyle = '#ff6a2a';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('BACK', FIELD.width / 2, by + 38);
  buttons.push({ x: bx, y: by, w: bw, h: bh, id: 'back' });
  ctx.textAlign = 'left';
}

function drawPaused(ctx, buttons) {
  ctx.fillStyle = 'rgba(12,6,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, 300);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume', FIELD.width / 2, 350);
  const bw = 300;
  const bh = 58;
  const bx = FIELD.width / 2 - bw / 2;
  ctx.fillStyle = '#ff6a2a';
  roundRect(ctx, bx, 400, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('RESUME', FIELD.width / 2, 438);
  buttons.push({ x: bx, y: 400, w: bw, h: bh, id: 'resume' });
  ctx.textAlign = 'left';
}

function drawOver(ctx, match, buttons) {
  const winner = match.fighters[match.winner ?? 0];
  const loser = match.fighters[1 - (match.winner ?? 0)];
  ctx.fillStyle = 'rgba(12,6,24,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.def.accent;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = winner.def.main;
  ctx.shadowBlur = 30;
  ctx.fillText(`${winner.def.name} WINS!`, FIELD.width / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${winner.def.name} ${winner.def.title} defeats ${loser.def.name} — ${winner.wins} : ${loser.wins}`, FIELD.width / 2, 310);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press Enter or click Rematch to fight again.', FIELD.width / 2, 350);
  const bw = 300;
  const bh = 58;
  const bx = FIELD.width / 2 - bw / 2;
  ctx.fillStyle = '#ff6a2a';
  roundRect(ctx, bx, 400, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('REMATCH', FIELD.width / 2, 438);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, bx, 474, bw, bh, 12);
  ctx.fill();
  ctx.fillText('TITLE SCREEN', FIELD.width / 2, 512);
  buttons.push({ x: bx, y: 400, w: bw, h: bh, id: 'rematch' });
  buttons.push({ x: bx, y: 474, w: bw, h: bh, id: 'title' });
  ctx.textAlign = 'left';
}

/** A tiny on-screen hint during the fight, bottom centre. */
function drawFightHint(ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P1: WASD · F punch · G kick · H special · S block · E dash      P2: Arrows · J punch · K kick · L special · ↓ block · ; dash      P pause', FIELD.width / 2, 706);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  /**
   * Paint everything for one frame. `match` is the combat state (null on the
   * title screen before a match exists), `screen` one of SCREEN, `t` the
   * wall-clock seconds for idle animation. Returns the clickable buttons.
   */
  function draw(match, screen, t) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    const buttons = [];
    const shakeX = match ? (Math.random() * 2 - 1) * match.shake : 0;
    const shakeY = match ? (Math.random() * 2 - 1) * match.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawStage(ctx, t);
    if (match) {
      // Loser first so the winner draws on top in the KO pose.
      const order = match.roundWinner === 0 ? [1, 0] : [0, 1];
      for (const i of order) drawFighter(ctx, match.fighters[i], t);
      drawProjectiles(ctx, match);
      drawSparks(ctx, match);
    }
    ctx.restore();
    if (match && (screen === SCREEN.PLAY || screen === SCREEN.PAUSED)) drawHUD(ctx, match);
    if (match && screen === SCREEN.PLAY) {
      if (match.phase === PHASE.INTRO) banner(ctx, match.banner, match.bannerSub, false);
      else if (match.phase === PHASE.FIGHT && match.phaseTime < 0.7 && match.banner === 'FIGHT!') banner(ctx, 'FIGHT!', '', true);
      else if (match.phase === PHASE.KO) banner(ctx, match.banner, match.bannerSub, true);
      else if (match.phase === PHASE.ROUND_END) banner(ctx, match.banner, match.bannerSub, false);
      drawFightHint(ctx);
    }
    if (screen === SCREEN.TITLE) drawTitle(ctx, t, buttons);
    if (screen === SCREEN.SELECT) drawHowTo(ctx, buttons);
    if (screen === SCREEN.PAUSED) drawPaused(ctx, buttons);
    if (screen === SCREEN.OVER) drawOver(ctx, match, buttons);
    return buttons;
  }

  return { draw };
}
