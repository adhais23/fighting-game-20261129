// Sound effects, synthesized with WebAudio — no audio files, no network.
// Everything is guarded: if the browser has no audio or the user never
// interacted, the game stays silent instead of throwing.

let ctx = null;
let master = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const a = audio();
  if (a && a.state === 'suspended') a.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const a = audio();
  if (!a) return;
  try {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, a.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(a.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

function noise(dur, vol, lowpass) {
  const a = audio();
  if (!a) return;
  try {
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const filter = a.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = a.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  } catch {
    // Audio is decoration; never break the game.
  }
}

export const sfx = {
  hit() {
    noise(0.09, 0.7, 900);
    tone(140, 0.1, 'sine', 0.8, 60);
  },
  block() {
    tone(320, 0.06, 'square', 0.25, 220);
    noise(0.05, 0.25, 2400);
  },
  special() {
    tone(220, 0.25, 'sawtooth', 0.3, 880);
    noise(0.2, 0.2, 3200);
  },
  ko() {
    tone(90, 0.7, 'sine', 0.9, 30);
    noise(0.5, 0.6, 500);
  },
  bell() {
    tone(880, 0.5, 'triangle', 0.5);
    tone(1320, 0.4, 'triangle', 0.3);
  },
  click() {
    tone(660, 0.05, 'square', 0.2);
  },
  jump() {
    tone(300, 0.12, 'sine', 0.2, 520);
  },
};

/** Play the named cue from combat's one-frame event list. */
export function playEvent(name) {
  if (name === 'hit') sfx.hit();
  else if (name === 'block') sfx.block();
  else if (name === 'special') sfx.special();
  else if (name === 'ko') sfx.ko();
  else if (name === 'bell') sfx.bell();
}
