// Keyboard and mouse input for two players on one keyboard, plus clickable
// on-screen buttons. Held keys steer; attack presses are queued as one-shot
// events and taken once by the loop, so a press between two frames is never
// lost and never counted twice.

export const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  heavy: ['KeyG'],
  special: ['KeyH'],
  dash: ['KeyE'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['KeyJ', 'Comma'],
  heavy: ['KeyK', 'Period'],
  special: ['KeyL', 'Slash'],
  dash: ['Semicolon', 'Quote'],
};

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

/**
 * One player's live input. `held` is the current key state; `pressed` is a
 * queue of attack names the loop takes once per frame.
 */
export function createPlayerInput(keys) {
  return {
    keys,
    left: false,
    right: false,
    jump: false,
    block: false,
    pressed: [],
  };
}

export function createInput(canvas) {
  const p1 = createPlayerInput(P1_KEYS);
  const p2 = createPlayerInput(P2_KEYS);
  const players = [p1, p2];
  let confirm = false;
  let pause = false;
  /** Clickable buttons, registered by the renderer each frame: {x,y,w,h,id}. */
  let buttons = [];
  /** Clicks waiting to be taken: button ids, in order. */
  let clicks = [];

  function setKey(player, code, down) {
    const k = player.keys;
    if (k.left.includes(code)) player.left = down;
    else if (k.right.includes(code)) player.right = down;
    else if (k.jump.includes(code)) player.jump = down;
    else if (k.block.includes(code)) player.block = down;
    else if (down) {
      if (k.jab.includes(code)) player.pressed.push('jab');
      else if (k.heavy.includes(code)) player.pressed.push('heavy');
      else if (k.special.includes(code)) player.pressed.push('special');
      else if (k.dash.includes(code)) player.pressed.push('dash');
    }
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) confirm = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) pause = true;
    } else {
      for (const player of players) setKey(player, event.code, true);
    }
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    for (const player of players) setKey(player, event.code, false);
  });
  window.addEventListener('blur', () => {
    for (const player of players) {
      player.left = player.right = player.jump = player.block = false;
      player.pressed.length = 0;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        clicks.push(b.id);
        return;
      }
    }
    // A click anywhere else on the title screen also starts the fight.
    clicks.push('__anywhere__');
  });

  return {
    p1,
    p2,
    registerButtons(list) {
      buttons = list;
    },
    takeConfirm() {
      const value = confirm;
      confirm = false;
      return value;
    },
    takePause() {
      const value = pause;
      pause = false;
      return value;
    },
    takeClicks() {
      const value = clicks;
      clicks = [];
      return value;
    },
  };
}
