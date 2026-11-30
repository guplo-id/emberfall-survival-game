// Emberfall's world: the rules, the forest, the fire and the wolves.
// Pure logic — no drawing, no sound. step(dt, cmd) advances the simulation
// and returns an event bitmask the main loop turns into sound and toasts.
// Deterministic: everything random comes from the seeded generator, so the
// same seed always grows the same forest and the same nights.
import {
  DAY_LENGTH, GATHER, MARA_LINES, MEDALS, METERS, NIGHT_LENGTH, OBJECTIVES,
  PLAYER, SCORE, UPGRADES, WALL, WOLF, WORLD_H, WORLD_W,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_DAWN = 4;
export const EVENT_DUSK = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_GATHER = 32;
export const EVENT_BUILD = 64;
export const EVENT_STOKE = 128;
export const EVENT_EAT = 256;
export const EVENT_WALL_DOWN = 512;
export const EVENT_SWING = 1024;
export const EVENT_UPGRADE = 2048;

export const FIRE_X = WORLD_W / 2;
export const FIRE_Y = WORLD_H / 2 - 30;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  const world = {
    seed,
    rng: createRandom(seed),
    state: null,
  };

  function freshState() {
    return {
      time: 0,
      phase: 'day',
      phaseT: 0,
      day: 1,
      player: {
        x: FIRE_X + 90, y: FIRE_Y + 70, fx: -1, fy: 0,
        hp: PLAYER.maxHealth, maxHp: PLAYER.maxHealth,
        hunger: 100, warmth: 100,
        swingCd: 0, swingAnim: 0, moving: false,
      },
      fire: 82,
      maxFire: 100,
      inv: { wood: 0, stone: 0, berries: 2, embers: 0 },
      gathered: { wood: 0, stone: 0, berries: 0 },
      resources: [],
      walls: [],
      wolves: [],
      wolvesPlanned: 0,
      wolvesSpawned: 0,
      spawnT: 0,
      killsNight: 0,
      damageNight: 0,
      score: 0,
      kills: 0,
      nights: 0,
      stars: [],
      lastStars: 0,
      objectives: Object.fromEntries(OBJECTIVES.map((o) => [o.id, false])),
      upgradesOwned: [],
      upgradeChoices: null,
      toasts: [],
      floaters: [],
      medals: [],
      over: false,
      overReason: '',
      lowFireWarned: false,
      lowHungerWarned: false,
      lowHealthWarned: false,
      firstWolfSeen: false,
      gatherTarget: null,
      gatherProgress: 0,
      buildHintT: 0,
      stokeHintT: 0,
    };
  }

  function scatterResources(state) {
    const rng = world.rng;
    const spots = [];
    function farFromFire(x, y) {
      return dist(x, y, FIRE_X, FIRE_Y) > 260;
    }
    function farFromOthers(x, y) {
      return spots.every((s) => dist(x, y, s.x, s.y) > 90);
    }
    function place(kind) {
      for (let tries = 0; tries < 60; tries += 1) {
        const x = rng.range(90, WORLD_W - 90);
        const y = rng.range(90, WORLD_H - 90);
        if (farFromFire(x, y) && farFromOthers(x, y)) {
          spots.push({ x, y });
          return { kind, x, y, left: GATHER[kind].max, max: GATHER[kind].max, sway: rng.range(0, 6.28) };
        }
      }
      return { kind, x: rng.range(200, WORLD_W - 200), y: rng.range(200, WORLD_H - 200), left: GATHER[kind].max, max: GATHER[kind].max, sway: 0 };
    }
    for (let i = 0; i < 12; i += 1) state.resources.push(place('pine'));
    for (let i = 0; i < 8; i += 1) state.resources.push(place('bush'));
    for (let i = 0; i < 8; i += 1) state.resources.push(place('stone'));
  }

  function buildWallSlots(state) {
    for (let i = 0; i < WALL.slots; i += 1) {
      const a = (i / WALL.slots) * Math.PI * 2 - Math.PI / 2;
      state.walls.push({
        slot: i, angle: a,
        x: FIRE_X + Math.cos(a) * WALL.ringRadius,
        y: FIRE_Y + Math.sin(a) * WALL.ringRadius,
        hp: 0, alive: false,
      });
    }
  }

  function addToast(state, text) {
    if (state.toasts.some((t) => t.text === text)) return;
    state.toasts.push({ text, t: 0 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function addFloater(state, x, y, text) {
    state.floaters.push({ x, y, text, t: 0 });
    if (state.floaters.length > 14) state.floaters.shift();
  }

  function earnMedal(state, id) {
    if (state.medals.includes(id)) return;
    state.medals.push(id);
    const medal = MEDALS.find((m) => m.id === id);
    if (medal) addToast(state, `Medal earned — ${medal.name}: ${medal.desc}`);
  }

  function checkObjectives(state) {
    if (state.gathered.wood >= 10) state.objectives.wood10 = true;
    if (state.inv.wood >= 30) earnMedal(state, 'hoarder');
    if (state.walls.filter((w) => w.alive).length >= WALL.slots) earnMedal(state, 'builder');
    if (state.day >= 4) earnMedal(state, 'week');
  }

  function nearestResource(state, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const r of state.resources) {
      if (r.left <= 0) continue;
      const d = dist(x, y, r.x, r.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best ? { resource: best, d: bestD } : null;
  }

  function nearestWolf(state, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const w of state.wolves) {
      const d = dist(x, y, w.x, w.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best ? { wolf: best, d: bestD } : null;
  }

  function spawnWolf(state) {
    const rng = world.rng;
    const side = rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = rng.range(60, WORLD_W - 60); y = 50; }
    else if (side === 1) { x = rng.range(60, WORLD_W - 60); y = WORLD_H - 50; }
    else if (side === 2) { x = 50; y = rng.range(60, WORLD_H - 60); }
    else { x = WORLD_W - 50; y = rng.range(60, WORLD_H - 60); }
    const night = state.day;
    state.wolves.push({
      x, y,
      hp: WOLF.baseHp + WOLF.hpPerNight * (night - 1),
      maxHp: WOLF.baseHp + WOLF.hpPerNight * (night - 1),
      speed: Math.min(WOLF.maxSpeed, WOLF.baseSpeed + WOLF.speedPerNight * (night - 1)),
      biteCd: 0, hitFlash: 0, walkPhase: rng.range(0, 6.28),
    });
    state.wolvesSpawned += 1;
    if (!state.firstWolfSeen) {
      state.firstWolfSeen = true;
      addToast(state, MARA_LINES.firstWolf);
    }
  }

  function startNight(state) {
    state.phase = 'night';
    state.phaseT = 0;
    state.wolvesPlanned = Math.min(WOLF.countMax, WOLF.countBase + WOLF.countPerNight * (state.day - 1));
    state.wolvesSpawned = 0;
    state.spawnT = 0;
    state.killsNight = 0;
    state.damageNight = 0;
    addToast(state, MARA_LINES.dusk);
    if (state.day >= 3) addToast(state, MARA_LINES.night3);
  }

  function pickUpgrades(state) {
    const pool = UPGRADES.filter((u) => !state.upgradesOwned.includes(u.id));
    if (pool.length === 0) return null;
    const rng = world.rng;
    const picks = [];
    const copy = [...pool];
    while (picks.length < 3 && copy.length > 0) {
      picks.push(copy.splice(Math.floor(rng.next() * copy.length), 1)[0]);
    }
    return picks;
  }

  function startDawn(state) {
    state.phase = 'day';
    state.phaseT = 0;
    state.day += 1;
    state.nights += 1;
    state.score += SCORE.perDawn;
    const stars = state.damageNight === 0 ? 3 : state.damageNight <= 25 ? 2 : 1;
    state.lastStars = stars;
    state.stars.push(stars);
    if (stars === 3) earnMedal(state, 'three-stars');
    if (state.nights === 1) {
      state.objectives.dawn = true;
      earnMedal(state, 'first-dawn');
    }
    if (state.killsNight >= 5) earnMedal(state, 'wolfbane');
    state.wolves.length = 0;
    for (const r of state.resources) r.left = r.max;
    state.fire = Math.min(state.maxFire, state.fire + 15);
    state.upgradeChoices = pickUpgrades(state);
    addToast(state, MARA_LINES.dawn);
    addToast(state, `Night ${state.nights} survived — ${stars} star${stars === 1 ? '' : 's'}! +${SCORE.perDawn} score.`);
  }

  function applyUpgrade(state, id) {
    const p = state.player;
    state.upgradesOwned.push(id);
    if (id === 'axe') state.axeBonus = (state.axeBonus ?? 0) + 1;
    if (id === 'coat') state.coat = true;
    if (id === 'boots') state.boots = true;
    if (id === 'torch') state.torchBonus = (state.torchBonus ?? 0) + 8;
    if (id === 'pack') {
      state.maxFire += 30;
      state.fire = Math.min(state.maxFire, state.fire + 20);
    }
    if (id === 'heart') {
      p.maxHp += 25;
      p.hp = Math.min(p.maxHp, p.hp + 25);
    }
    state.upgradeChoices = null;
    const up = UPGRADES.find((u) => u.id === id);
    if (up) addToast(state, `Boon chosen — ${up.name}: ${up.desc}`);
  }

  function damagePlayer(state, amount, reason) {
    const p = state.player;
    p.hp -= amount;
    state.damageNight += amount;
    addFloater(state, p.x, p.y - 30, `-${Math.round(amount)}`);
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      state.overReason = reason;
    }
  }

  world.reset = function reset() {
    world.rng = createRandom(world.seed);
    world.state = freshState();
    scatterResources(world.state);
    buildWallSlots(world.state);
    addToast(world.state, MARA_LINES.start);
    return world.state;
  };

  world.applyUpgrade = function apply(id) {
    if (!world.state || !world.state.upgradeChoices) return false;
    if (!world.state.upgradeChoices.some((u) => u.id === id)) return false;
    applyUpgrade(world.state, id);
    return true;
  };

  // Helpers the screenshot autopilot (and only it) uses.
  world.helpers = {
    nearestResource: (x, y) => nearestResource(world.state, x, y),
    nearestWolf: (x, y) => nearestWolf(world.state, x, y),
    firePos: () => ({ x: FIRE_X, y: FIRE_Y }),
    isNight: () => world.state.phase === 'night',
    emptyWallSlot: () => world.state.walls.find((w) => !w.alive) ?? null,
    wallsAlive: () => world.state.walls.filter((w) => w.alive).length,
  };

  world.step = function step(dt, cmd) {
    const state = world.state;
    if (!state || state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    const p = state.player;
    state.time += dt;

    // --- phase clock ---
    state.phaseT += dt;
    if (state.phase === 'day' && state.phaseT >= DAY_LENGTH) {
      startNight(state);
      events |= EVENT_DUSK;
    } else if (state.phase === 'night' && state.phaseT >= NIGHT_LENGTH) {
      startDawn(state);
      events |= EVENT_DAWN;
      if (state.upgradeChoices) events |= EVENT_UPGRADE;
    }

    // --- toasts and floaters age ---
    for (const t of state.toasts) t.t += dt;
    state.toasts = state.toasts.filter((t) => t.t < 5);
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < 1.1);

    // --- movement ---
    const speed = PLAYER.speed * (state.boots ? 1.15 : 1);
    p.moving = Boolean(cmd && (cmd.mx !== 0 || cmd.my !== 0));
    if (cmd && (cmd.mx !== 0 || cmd.my !== 0)) {
      p.x += cmd.mx * speed * dt;
      p.y += cmd.my * speed * dt;
      p.fx = cmd.mx;
      p.fy = cmd.my;
    }
    if (cmd && cmd.aim) {
      const dx = cmd.aim.x - p.x;
      const dy = cmd.aim.y - p.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        p.fx = dx / len;
        p.fy = dy / len;
      }
    }
    p.x = clamp(p.x, 30, WORLD_W - 30);
    p.y = clamp(p.y, 30, WORLD_H - 30);

    // Solid things push the player out: pines, stones, walls, the fire itself.
    function pushOut(x, y, r) {
      const d = dist(p.x, p.y, x, y);
      const min = r + PLAYER.radius - 2;
      if (d < min && d > 0.01) {
        p.x = x + ((p.x - x) / d) * min;
        p.y = y + ((p.y - y) / d) * min;
      }
    }
    for (const r of state.resources) {
      if (r.left > 0 && (r.kind === 'pine' || r.kind === 'stone')) pushOut(r.x, r.y, 24);
    }
    for (const w of state.walls) if (w.alive) pushOut(w.x, w.y, 13);
    pushOut(FIRE_X, FIRE_Y, 34);

    // --- gathering (hold E near a resource) ---
    const near = nearestResource(state, p.x, p.y);
    if (cmd && cmd.gather && near && near.d <= PLAYER.gatherRange && near.resource.left > 0) {
      const res = near.resource;
      if (state.gatherTarget !== res) {
        state.gatherTarget = res;
        state.gatherProgress = 0;
      }
      state.gatherProgress += dt / GATHER[res.kind].channel;
      if (state.gatherProgress >= 1) {
        state.gatherProgress = 0;
        res.left -= 1;
        const bonus = res.kind === 'pine' ? (state.axeBonus ?? 0) : 0;
        const amount = GATHER[res.kind].yield + bonus;
        state.inv[GATHER[res.kind].resource] += amount;
        state.gathered[GATHER[res.kind].resource] += amount;
        state.score += SCORE.perResource * amount;
        addFloater(state, res.x, res.y - 34, `+${amount} ${GATHER[res.kind].resource}`);
        events |= EVENT_GATHER;
        if (res.kind === 'pine') state.objectives.chop = true;
        checkObjectives(state);
      }
    } else {
      state.gatherTarget = null;
      state.gatherProgress = 0;
    }

    // --- torch swing (hold Space or mouse) ---
    p.swingCd = Math.max(0, p.swingCd - dt);
    p.swingAnim = Math.max(0, p.swingAnim - dt);
    if (cmd && cmd.attack && p.swingCd <= 0) {
      p.swingCd = PLAYER.torchCooldown;
      p.swingAnim = 0.22;
      events |= EVENT_SWING;
      const damage = PLAYER.torchDamage + (state.torchBonus ?? 0);
      for (const w of [...state.wolves]) {
        const d = dist(p.x, p.y, w.x, w.y);
        if (d > PLAYER.torchRange + WOLF.radius) continue;
        const ang = Math.atan2(w.y - p.y, w.x - p.x);
        const face = Math.atan2(p.fy, p.fx);
        let diff = Math.abs(ang - face);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > PLAYER.torchArc / 2) continue;
        w.hp -= damage;
        w.hitFlash = 0.18;
        const kd = dist(p.x, p.y, w.x, w.y) || 1;
        w.x += ((w.x - p.x) / kd) * PLAYER.torchKnockback * dt * 6;
        w.y += ((w.y - p.y) / kd) * PLAYER.torchKnockback * dt * 6;
        addFloater(state, w.x, w.y - 26, `-${damage}`);
        if (w.hp <= 0) {
          state.wolves = state.wolves.filter((o) => o !== w);
          state.kills += 1;
          state.killsNight += 1;
          state.score += SCORE.perWolf;
          state.inv.embers += 1;
          addFloater(state, w.x, w.y - 44, `+${SCORE.perWolf} wolf down!`);
          events |= EVENT_WOLF_DIE;
        } else {
          events |= EVENT_HIT;
        }
      }
    }

    // --- build a spike wall (B, one press) ---
    if (cmd && cmd.build) {
      const slot = state.walls.find((w) => !w.alive);
      const nearFire = dist(p.x, p.y, FIRE_X, FIRE_Y) <= WALL.buildRange;
      if (!slot) addToast(state, 'All 8 spike walls already stand.');
      else if (!nearFire) addToast(state, 'Step closer to the campfire to raise a wall.');
      else if (state.inv.wood < WALL.costWood || state.inv.stone < WALL.costStone) {
        if (state.buildHintT <= 0) {
          addToast(state, `A wall needs ${WALL.costWood} wood + ${WALL.costStone} stone. Chop pines, chip stone.`);
          state.buildHintT = 4;
        }
      } else {
        state.inv.wood -= WALL.costWood;
        state.inv.stone -= WALL.costStone;
        slot.alive = true;
        slot.hp = WALL.hp;
        state.score += 15;
        state.objectives.wall = true;
        addFloater(state, slot.x, slot.y - 24, 'Wall raised!');
        addToast(state, MARA_LINES.wallBuilt);
        events |= EVENT_BUILD;
        checkObjectives(state);
      }
    }
    state.buildHintT = Math.max(0, state.buildHintT - dt);

    // --- stoke the fire (F, one press) ---
    if (cmd && cmd.stoke) {
      if (state.inv.wood < METERS.stokeWoodCost) {
        if (state.stokeHintT <= 0) {
          addToast(state, `Stoking needs ${METERS.stokeWoodCost} wood.`);
          state.stokeHintT = 4;
        }
      } else if (state.fire >= state.maxFire) {
        addToast(state, 'The fire already burns at its brightest.');
      } else {
        state.inv.wood -= METERS.stokeWoodCost;
        state.fire = Math.min(state.maxFire, state.fire + METERS.stokeFireGain);
        state.objectives.stoke = true;
        addFloater(state, FIRE_X, FIRE_Y - 52, `+${METERS.stokeFireGain} fire`);
        events |= EVENT_STOKE;
      }
    }
    state.stokeHintT = Math.max(0, state.stokeHintT - dt);

    // --- eat a berry (Q, one press) ---
    if (cmd && cmd.eat) {
      if (state.inv.berries <= 0) addToast(state, 'No berries. Berry bushes grow around the clearing.');
      else if (p.hunger >= 100 && p.hp >= p.maxHp) addToast(state, 'You are full and hale — save the berries.');
      else {
        state.inv.berries -= 1;
        p.hunger = Math.min(100, p.hunger + METERS.eatHungerGain);
        p.hp = Math.min(p.maxHp, p.hp + METERS.eatHealthGain);
        state.objectives.eat = true;
        addFloater(state, p.x, p.y - 30, `+${METERS.eatHungerGain} hunger`);
        events |= EVENT_EAT;
      }
    }

    // --- meters ---
    p.hunger = Math.max(0, p.hunger - METERS.hungerDrain * dt);
    const nearFire = dist(p.x, p.y, FIRE_X, FIRE_Y) <= METERS.fireRadiusBase + state.fire * METERS.fireRadiusPerPoint;
    const coatMul = state.coat ? 0.6 : 1;
    if (nearFire) p.warmth = Math.min(100, p.warmth + METERS.warmthFireRegen * dt);
    else if (state.phase === 'night') p.warmth = Math.max(0, p.warmth - METERS.warmthNightDrain * coatMul * dt);
    else p.warmth = Math.max(0, p.warmth - METERS.warmthDayDrain * coatMul * dt);
    const fireDrain = state.phase === 'night' ? METERS.fireNightDrain : METERS.fireDayDrain;
    state.fire = Math.max(0, state.fire - fireDrain * dt);
    if (p.hunger <= 0) damagePlayer(state, METERS.starveHealthDrain * dt, 'starved');
    if (p.warmth <= 0) damagePlayer(state, METERS.freezeHealthDrain * dt, 'froze');
    if (p.hunger > 60 && p.warmth > 40 && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + METERS.healthyRegen * dt);
    if (state.fire <= 0 && state.phase === 'night') damagePlayer(state, 1.5 * dt, 'the fire died');
    state.score += SCORE.perSecond * dt;

    // Meter warnings, once per dip.
    if (state.fire < 25 && !state.lowFireWarned) {
      state.lowFireWarned = true;
      addToast(state, MARA_LINES.lowFire);
    }
    if (state.fire > 40) state.lowFireWarned = false;
    if (p.hunger < 25 && !state.lowHungerWarned) {
      state.lowHungerWarned = true;
      addToast(state, MARA_LINES.lowHunger);
    }
    if (p.hunger > 45) state.lowHungerWarned = false;
    if (p.hp < 30 && !state.lowHealthWarned) {
      state.lowHealthWarned = true;
      addToast(state, MARA_LINES.lowHealth);
    }
    if (p.hp > 55) state.lowHealthWarned = false;

    // --- wolf spawning, staggered through the first half of the night ---
    if (state.phase === 'night' && state.wolvesSpawned < state.wolvesPlanned) {
      state.spawnT += dt;
      if (state.spawnT >= 2.2) {
        state.spawnT = 0;
        spawnWolf(state);
      }
    }

    // --- wolves think and act ---
    for (const w of [...state.wolves]) {
      w.hitFlash = Math.max(0, w.hitFlash - dt);
      w.biteCd = Math.max(0, w.biteCd - dt);
      w.walkPhase += dt * 9;
      // A live wall in the way gets chewed first.
      let wall = null;
      let wallD = Infinity;
      for (const sl of state.walls) {
        if (!sl.alive) continue;
        const d = dist(w.x, w.y, sl.x, sl.y);
        if (d < wallD) {
          wallD = d;
          wall = sl;
        }
      }
      const dFire = dist(w.x, w.y, FIRE_X, FIRE_Y);
      const dPlayer = dist(w.x, w.y, p.x, p.y);
      let tx;
      let ty;
      let moving = true;
      if (wall && wallD < 52) {
        // A live wall in the way gets chewed first: walls earn their wood.
        tx = wall.x;
        ty = wall.y;
        moving = wallD > 30;
        if (wallD <= 32) {
          wall.hp -= WOLF.wallDamage * dt;
          if (wall.hp <= 0) {
            wall.alive = false;
            wall.hp = 0;
            addToast(state, MARA_LINES.wallDown);
            events |= EVENT_WALL_DOWN;
          }
        }
      } else if (dPlayer <= 30) {
        // Point-blank, the wolf snaps at the keeper standing in its way.
        tx = p.x;
        ty = p.y;
        moving = false;
        if (w.biteCd <= 0) {
          w.biteCd = WOLF.biteCooldown;
          damagePlayer(state, WOLF.biteDamage, 'a wolf bite');
          events |= EVENT_HIT;
          p.x += ((p.x - w.x) / (dPlayer || 1)) * 26;
          p.y += ((p.y - w.y) / (dPlayer || 1)) * 26;
        }
      } else if (dFire < 120) {
        // The hunt is for the fire: tear at it until the keeper drives you off.
        tx = FIRE_X;
        ty = FIRE_Y;
        moving = dFire > 58;
        if (dFire <= 62) state.fire = Math.max(0, state.fire - WOLF.fireDamage * dt);
      } else if (dPlayer < 70) {
        tx = p.x;
        ty = p.y;
        moving = dPlayer > 26;
      } else {
        tx = FIRE_X;
        ty = FIRE_Y;
      }
      if (moving) {
        const d = dist(w.x, w.y, tx, ty) || 1;
        const sp = w.speed * (state.fire < 20 ? 1.12 : 1);
        w.x += ((tx - w.x) / d) * sp * dt;
        w.y += ((ty - w.y) / d) * sp * dt;
      }
      w.x = clamp(w.x, 20, WORLD_W - 20);
      w.y = clamp(w.y, 20, WORLD_H - 20);
    }

    if (state.over) events |= EVENT_OVER;
    return events;
  };

  world.reset();
  return world;
}
