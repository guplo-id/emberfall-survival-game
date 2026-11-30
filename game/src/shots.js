// Screenshot scenes behind ?shot=start|day|night|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so every frame is what a short game really looks like —
// and the same seed always gives the same frame.
import { DAY_LENGTH, NIGHT_LENGTH, PLAYER, STEP, WALL } from './config.js';
import { FIRE_X, FIRE_Y } from './world.js';
import { SCREEN_DAWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DAY_SECONDS = 27;
const NIGHT_DAY_SECONDS = DAY_LENGTH;
const NIGHT_SECONDS = 8;
const END_LIMIT_SECONDS = 600;
const IDLE = { mx: 0, my: 0, gather: false, attack: false, aim: null, build: false, stoke: false, eat: false, mute: false, upgrade: -1 };

function toward(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { mx: 0, my: 0 };
  return { mx: dx / len, my: dy / len };
}

function autopilot(world, state, lazy) {
  const cmd = { ...IDLE };
  const p = state.player;
  const h = world.helpers;
  if (state.upgradeChoices) {
    world.applyUpgrade(state.upgradeChoices[0].id);
    return cmd;
  }
  if (p.hunger < 45 && state.inv.berries > 0) cmd.eat = true;
  if (state.phase === 'night') {
    if (lazy) return cmd; // A hurried player stands still: the wolves win.
    const near = h.nearestWolf(p.x, p.y);
    if (near && near.d < 120) {
      const mv = toward(state, near.wolf.x, near.wolf.y);
      cmd.mx = mv.mx;
      cmd.my = mv.my;
      cmd.aim = { x: near.wolf.x, y: near.wolf.y };
      cmd.attack = near.d < PLAYER.torchRange + 10;
      return cmd;
    }
    if (state.fire < 45 && state.inv.wood >= 3) {
      const mv = toward(state, FIRE_X, FIRE_Y);
      cmd.mx = mv.mx;
      cmd.my = mv.my;
      if (Math.hypot(p.x - FIRE_X, p.y - FIRE_Y) < 200) cmd.stoke = true;
      return cmd;
    }
    const mv = toward(state, FIRE_X + 60, FIRE_Y + 40);
    cmd.mx = mv.mx;
    cmd.my = mv.my;
    return cmd;
  }
  // Day: gather, and get ready for the night before dusk.
  if (state.fire < 45 && state.inv.wood >= 3) {
    const mv = toward(state, FIRE_X, FIRE_Y);
    cmd.mx = mv.mx;
    cmd.my = mv.my;
    if (Math.hypot(p.x - FIRE_X, p.y - FIRE_Y) < 200) cmd.stoke = true;
    return cmd;
  }
  if (state.phaseT > DAY_LENGTH - 9 && h.wallsAlive() < 2 && state.inv.wood >= WALL.costWood && state.inv.stone >= WALL.costStone) {
    const mv = toward(state, FIRE_X, FIRE_Y);
    cmd.mx = mv.mx;
    cmd.my = mv.my;
    if (Math.hypot(p.x - FIRE_X, p.y - FIRE_Y) <= WALL.buildRange) cmd.build = true;
    return cmd;
  }
  const near = h.nearestResource(p.x, p.y);
  if (near) {
    const mv = toward(state, near.resource.x, near.resource.y);
    cmd.mx = mv.mx;
    cmd.my = mv.my;
    cmd.gather = near.d <= PLAYER.gatherRange;
    return cmd;
  }
  return cmd;
}

function runFor(world, seconds, pilot) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (world.state.over) break;
    world.step(STEP, pilot ? pilot(world, world.state) : IDLE);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. start: the title over a live camp. day: mid-morning,
 * gathering. night: the first night's wolf attack, walls up, fire lit.
 * end: the game-over screen after a careless night.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    runFor(world, DAY_SECONDS, (w, s) => autopilot(w, s, false));
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runFor(world, NIGHT_DAY_SECONDS, (w, s) => autopilot(w, s, false));
    runFor(world, NIGHT_SECONDS, (w, s) => autopilot(w, s, false));
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runFor(world, DAY_LENGTH, (w, s) => autopilot(w, s, false));
    runFor(world, END_LIMIT_SECONDS, (w, s) => autopilot(w, s, true));
    if (!world.state.over) {
      // The lazy pilot survived by luck: let the night finish the job.
      world.state.player.hp = 1;
      runFor(world, 120, () => IDLE);
    }
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  if (name === 'dawn') {
    runFor(world, DAY_LENGTH + NIGHT_LENGTH, (w, s) => autopilot(w, s, false));
    return { screen: world.state.upgradeChoices ? SCREEN_DAWN : SCREEN_PLAY, best: 0 };
  }
  runFor(world, START_SECONDS, null);
  return { screen: SCREEN_TITLE, best: 0 };
}
