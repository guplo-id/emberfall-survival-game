// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, dawn (pick a boon), paused and game over.
//
// ?seed=N fixes the forest and the wolves. ?shot=start|day|night|end|dawn
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot. window.__game exposes
// the live state for playtesting.
import { BEST_KEY, MEDALS_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import {
  EVENT_BUILD, EVENT_DAWN, EVENT_DUSK, EVENT_EAT, EVENT_GATHER, EVENT_HIT,
  EVENT_OVER, EVENT_STOKE, EVENT_SWING, EVENT_WALL_DOWN, EVENT_WOLF_DIE,
  createWorld,
} from './world.js';
import {
  createRenderer, SCREEN_DAWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function readMedals() {
  try {
    return JSON.parse(window.localStorage.getItem(MEDALS_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function saveMedals(list) {
  try {
    window.localStorage.setItem(MEDALS_KEY, JSON.stringify(list));
  } catch {
    // Storage can be off.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, 1.3);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, audio);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let medals = readMedals();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;
  // The title shows a live camp: a few idle seconds behind the title text.
  for (let i = 0; i < 5 / STEP; i += 1) {
    world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, aim: null, build: false, stoke: false, eat: false, mute: false, upgrade: -1 });
  }

  window.__game = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    get best() {
      return best;
    },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.startCrackle();
    announce('Playing. Gather by day — the wolves come at night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopCrackle();
    audio.gameOver();
    const score = Math.floor(world.state.score);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    const fresh = world.state.medals.filter((m) => !medals.includes(m));
    if (fresh.length > 0) {
      medals = [...medals, ...fresh];
      saveMedals(medals);
    }
    announce(`Game over. Score ${score}. Best ${best}.`);
  }

  function pickUpgrade(index) {
    const choices = world.state.upgradeChoices;
    if (!choices || index < 0 || index >= choices.length) return;
    audio.click();
    world.applyUpgrade(choices[index].id);
    screen = SCREEN_PLAY;
    announce('Boon chosen. The next night is coming — gather while you can.');
  }

  function playSounds(events, hpBefore) {
    const state = world.state;
    if (events & EVENT_GATHER) {
      if (state.gatherTarget && state.gatherTarget.kind === 'pine') audio.chop();
      else audio.pickup();
    }
    if (events & EVENT_SWING) audio.swing();
    if (events & EVENT_WOLF_DIE) audio.wolfDie();
    else if (events & EVENT_HIT) {
      if (state.player.hp < hpBefore) audio.hurt();
      else audio.hit();
    }
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_STOKE) audio.stoke();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_WALL_DOWN) audio.wallBreak();
    if (events & EVENT_DUSK) {
      audio.dusk();
      audio.howl();
    }
    if (events & EVENT_DAWN) audio.dawn();
  }

  function handleClick() {
    const at = input.takeClick();
    if (!at) return;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_DAWN) {
      const rects = renderer.dawnCardRects();
      for (let i = 0; i < rects.length; i += 1) {
        const r = rects[i];
        if (at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h) {
          pickUpgrade(i);
          return;
        }
      }
    }
  }

  function handleActions() {
    const actions = input.actions();
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(cmd) {
    const hpBefore = world.state.player.hp;
    const events = world.step(STEP, cmd);
    playSounds(events, hpBefore);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DAWN && world.state.upgradeChoices) {
      screen = SCREEN_DAWN;
      announce('Dawn! Choose a boon: 1, 2 or 3.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const cmd = input.command(renderer.cameraFor(world.state));
    handleClick();
    handleActions();
    if (cmd.mute) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_DAWN && cmd.upgrade >= 0) pickUpgrade(cmd.upgrade);
    if (screen === SCREEN_TITLE) {
      // The camp idles behind the title.
      while (accumulator >= STEP) {
        world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, aim: null, build: false, stoke: false, eat: false, mute: false, upgrade: -1 });
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(cmd);
        accumulator -= STEP;
      }
      if (screen !== SCREEN_PLAY) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted, now / 1000);
    input.endStep();
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
