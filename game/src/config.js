// Emberfall — tuning constants. One place for every number the rules use,
// so balancing the game means editing this file, never the logic.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 1680;
export const WORLD_H = 1120;

// A full day and a full night, in seconds. The whole game breathes on this rhythm.
export const DAY_LENGTH = 45;
export const NIGHT_LENGTH = 45;

export const STEP = 1 / 60;
export const BEST_KEY = 'emberfall-best';
export const MEDALS_KEY = 'emberfall-medals';

// The player: a keeper of the last campfire, hood up, torch in hand.
export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHealth: 100,
  torchRange: 92,
  torchArc: 1.9,
  torchDamage: 16,
  torchCooldown: 0.45,
  torchKnockback: 260,
  gatherRange: 74,
};

// Meters: hunger and warmth drain, fire burns down; stoking and eating push back.
export const METERS = {
  hungerDrain: 0.55,
  warmthNightDrain: 2.1,
  warmthDayDrain: 0.35,
  warmthFireRegen: 13,
  fireDayDrain: 0.5,
  fireNightDrain: 1.05,
  stokeWoodCost: 3,
  stokeFireGain: 38,
  eatHungerGain: 28,
  eatHealthGain: 5,
  starveHealthDrain: 2.0,
  freezeHealthDrain: 2.5,
  healthyRegen: 1.5,
  fireRadiusBase: 150,
  fireRadiusPerPoint: 1.6,
};

// Gathering: channel times and yields. Pines give wood, bushes berries, stones stone.
export const GATHER = {
  pine: { channel: 0.42, yield: 1, resource: 'wood', max: 3, label: 'Pine' },
  bush: { channel: 0.32, yield: 1, resource: 'berries', max: 3, label: 'Berry bush' },
  stone: { channel: 0.5, yield: 1, resource: 'stone', max: 3, label: 'Stone' },
};

// Spike walls: eight slots ring the campfire. A wall costs wood and stone.
export const WALL = {
  slots: 8,
  ringRadius: 205,
  costWood: 3,
  costStone: 1,
  hp: 30,
  buildRange: 250,
};

// Ember wolves: the night's threat. More, faster and tougher every night.
export const WOLF = {
  radius: 17,
  baseHp: 20,
  hpPerNight: 5,
  baseSpeed: 108,
  speedPerNight: 7,
  maxSpeed: 185,
  biteDamage: 7,
  biteCooldown: 1.2,
  wallDamage: 7,
  fireDamage: 3,
  countBase: 2,
  countPerNight: 1,
  countMax: 8,
  emberScore: 25,
};

// Scoring and the night's stars.
export const SCORE = {
  perResource: 2,
  perWolf: 25,
  perDawn: 100,
  perSecond: 0.2,
};

// The six objectives on the checklist. Tick them off and the camp survives.
export const OBJECTIVES = [
  { id: 'chop', label: 'Chop a pine (E)' },
  { id: 'wood10', label: 'Gather 10 wood' },
  { id: 'wall', label: 'Build a spike wall (B)' },
  { id: 'stoke', label: 'Stoke the fire (F)' },
  { id: 'eat', label: 'Eat a berry (Q)' },
  { id: 'dawn', label: 'Survive Night 1' },
];

// Dawn upgrades: pick one of three each dawn. Each changes how the next night plays.
export const UPGRADES = [
  { id: 'axe', name: 'Sharper Axe', desc: '+1 wood per chop' },
  { id: 'coat', name: 'Thick Coat', desc: 'Warmth drains 40% slower' },
  { id: 'boots', name: 'Swift Boots', desc: '+15% move speed' },
  { id: 'torch', name: 'Ember Torch', desc: '+8 torch damage' },
  { id: 'pack', name: 'Big Pack', desc: '+30 max fire, +20 fire now' },
  { id: 'heart', name: 'Stone Heart', desc: '+25 max health, heal 25' },
];

// Medals for deeds worth remembering.
export const MEDALS = [
  { id: 'first-dawn', name: 'First Dawn', desc: 'Survived Night 1' },
  { id: 'wolfbane', name: 'Wolfbane', desc: 'Drove off 5 wolves in one night' },
  { id: 'hoarder', name: 'Hoarder', desc: 'Held 30 wood at once' },
  { id: 'three-stars', name: 'Flawless Night', desc: 'A night with 3 stars' },
  { id: 'builder', name: 'Builder', desc: 'Raised all 8 spike walls' },
  { id: 'week', name: 'Week Keeper', desc: 'Survived to Day 4' },
];

// Old Mara speaks over the radio at the moments that matter.
export const MARA_LINES = {
  start: 'Mara: "Keeper, the fire is all we have left. Keep it alive."',
  dusk: 'Mara: "Dusk. They smell the smoke already. Get behind the spikes."',
  dawn: 'Mara: "Dawn! You are still here. Pick a boon, then gather — the next night is hungrier."',
  firstWolf: 'Mara: "Ember wolves! Swing the torch — fire is the only tongue they fear."',
  lowFire: 'Mara: "The fire is guttering! Stoke it, Keeper, before the dark leans in."',
  lowHunger: 'Mara: "Your belly is louder than the wolves. Eat a berry."',
  lowHealth: 'Mara: "You are bleeding light, Keeper. Berries. Fire. Breathe."',
  wallBuilt: 'Mara: "Good spikes. A wall that bites back."',
  wallDown: 'Mara: "A wall is down! They will pour through the gap."',
  night3: 'Mara: "Night three. The pack grows bold — and so do you."',
  season: 'Mara: "Season 2 — The Long Dark — is coming. The snow remembers every fire."',
};
