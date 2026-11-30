// All sound is synthesized with WebAudio: no audio files, nothing to download.
// Every effect is a short oscillator or filtered-noise burst. Silent until the
// player first presses a key or clicks (browsers demand a gesture), and M mutes.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
    } catch {
      // Sound is garnish.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.12, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.14, 990);
    },
    swing() {
      noise(0.12, 0.12, 2400);
    },
    hit() {
      noise(0.14, 0.3, 500);
      tone(90, 0.16, 'sawtooth', 0.14, 45);
    },
    wolfDie() {
      tone(320, 0.35, 'sawtooth', 0.12, 60);
    },
    howl() {
      tone(520, 0.9, 'sine', 0.07, 780);
      tone(780, 0.9, 'sine', 0.04, 1040);
    },
    stoke() {
      noise(0.35, 0.2, 1400);
      tone(220, 0.25, 'triangle', 0.1, 440);
    },
    build() {
      noise(0.12, 0.25, 700);
      tone(180, 0.1, 'square', 0.08, 120);
    },
    wallBreak() {
      noise(0.3, 0.3, 600);
    },
    hurt() {
      tone(200, 0.2, 'sawtooth', 0.16, 90);
    },
    eat() {
      tone(500, 0.1, 'sine', 0.14, 700);
      tone(700, 0.12, 'sine', 0.12, 900);
    },
    dawn() {
      tone(523, 0.5, 'sine', 0.12);
      tone(659, 0.5, 'sine', 0.1);
      tone(784, 0.7, 'sine', 0.12);
    },
    dusk() {
      tone(392, 0.5, 'sine', 0.1, 330);
      tone(330, 0.7, 'sine', 0.1, 262);
    },
    click() {
      tone(800, 0.05, 'sine', 0.08);
    },
    gameOver() {
      tone(330, 0.4, 'triangle', 0.14, 220);
      tone(262, 0.6, 'triangle', 0.14, 175);
      tone(196, 0.9, 'triangle', 0.14, 131);
    },
    startCrackle() {
      // Soft fire crackle while playing: tiny random pops, quiet by design.
      if (crackleTimer) return;
      crackleTimer = setInterval(() => {
        if (!muted && Math.random() < 0.5) noise(0.05, 0.05, 3000);
      }, 700);
    },
    stopCrackle() {
      if (crackleTimer) {
        clearInterval(crackleTimer);
        crackleTimer = null;
      }
    },
  };
}
