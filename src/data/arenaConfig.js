/**
 * Shan Arena layout and simulation tuning.
 *
 * Coordinates are in world units: X runs left/right, Z runs from the enemy
 * shrine (-) to the allied shrine (+). One unit is roughly one metre.
 */

export const ARENA = {
  name: 'Shan Arena',
  width: 60,
  length: 80,
  halfWidth: 30,
  halfLength: 40,
  playableHalfWidth: 26,
  playableHalfLength: 35,
  groundY: 0,
  playerSpawn: [0, 30],
  respawnJitter: 1.4,
};

export const TEAM_STYLE = {
  ally: {
    id: 'ally',
    name: 'Dawn Court',
    short: 'DAWN',
    color: '#55d9c2',
    ui: '#83f3dd',
    dark: '#123f3d',
    glow: '#9dffe8',
    banner: '#256964',
  },
  enemy: {
    id: 'enemy',
    name: 'Ember Court',
    short: 'EMBER',
    color: '#ef6672',
    ui: '#ff9ba2',
    dark: '#4a1d25',
    glow: '#ffb2b7',
    banner: '#7d2830',
  },
};

export const STRUCTURES = [
  {
    id: 'ally-core',
    team: 'ally',
    type: 'core',
    label: 'Dawn Ancestor Shrine',
    x: 0,
    z: 32,
    hp: 2200,
    radius: 3.6,
    attackRange: 9,
    attackDamage: 26,
    attackCooldown: 1.65,
    projectileSpeed: 12,
    modelHeight: 5.8,
  },
  {
    id: 'enemy-core',
    team: 'enemy',
    type: 'core',
    label: 'Ember Ancestor Shrine',
    x: 0,
    z: -32,
    hp: 2200,
    radius: 3.6,
    attackRange: 9,
    attackDamage: 26,
    attackCooldown: 1.65,
    projectileSpeed: 12,
    modelHeight: 5.8,
  },
  {
    id: 'ally-tower',
    team: 'ally',
    type: 'tower',
    label: 'Dawn Keeper',
    x: -7,
    z: 18,
    hp: 1050,
    radius: 2.2,
    attackRange: 9.5,
    attackDamage: 36,
    attackCooldown: 1.15,
    projectileSpeed: 14,
    modelHeight: 4.2,
  },
  {
    id: 'enemy-tower',
    team: 'enemy',
    type: 'tower',
    label: 'Ember Keeper',
    x: 7,
    z: -18,
    hp: 1050,
    radius: 2.2,
    attackRange: 9.5,
    attackDamage: 36,
    attackCooldown: 1.15,
    projectileSpeed: 14,
    modelHeight: 4.2,
  },
];

/** Minions walk this shared path. Enemy teams traverse it backwards. */
export const LANE_WAYPOINTS = [
  [0, 29],
  [0, 23],
  [0, 15],
  [0, 8],
  [0, 1],
  [0, -7],
  [0, -14],
  [0, -22],
  [0, -29],
];

/** Purely visual side paths that make the arena read as a multi-lane space. */
export const SIDE_PATHS = [
  {
    team: 'ally',
    points: [
      [-23, 29],
      [-24, 18],
      [-20, 7],
      [-14, -2],
      [-10, -12],
    ],
  },
  {
    team: 'enemy',
    points: [
      [23, -29],
      [24, -18],
      [20, -7],
      [14, 2],
      [10, 12],
    ],
  },
];

export const MINION_RULES = {
  firstWaveAt: 4,
  spawnInterval: 18,
  aggroRange: 7.2,
  structureAggroRange: 6.5,
  laneLeash: 11,
  melee: {
    kind: 'melee',
    label: 'Tiger Spear',
    hp: 185,
    damage: 16,
    range: 2.2,
    speed: 3.05,
    attackCooldown: 1.15,
    radius: 0.55,
    xp: 20,
    gold: 7,
    color: '#d8b968',
  },
  ranged: {
    kind: 'ranged',
    label: 'Banner Archer',
    hp: 135,
    damage: 13,
    range: 5.3,
    speed: 2.9,
    attackCooldown: 1.45,
    radius: 0.48,
    projectileSpeed: 13,
    xp: 24,
    gold: 8,
    color: '#e99373',
  },
  siege: {
    kind: 'siege',
    label: 'Gong Ram',
    hp: 330,
    damage: 29,
    range: 6,
    speed: 2.25,
    attackCooldown: 2.2,
    radius: 0.8,
    projectileSpeed: 10,
    xp: 42,
    gold: 16,
    color: '#cba14c',
  },
  perWave: { melee: 3, ranged: 1 },
  siegeEvery: 3,
  maxPerTeam: 16,
};

export const BOT_RULES = {
  allyCount: 1,
  enemyCount: 1,
  aggroRange: 10,
  minionAssistRange: 8,
  retreatHp: 0.28,
  retreatUntil: 0.7,
  thinkInterval: 0.24,
  skillChance: 0.48,
  structureDefendRange: 15,
  respawnTime: 9,
};

export const HERO_RULES = {
  respawnBase: 6,
  respawnPerLevel: 0.6,
  xpShareRadius: 9,
  xpLevelBase: 100,
  xpLevelGrowth: 75,
  maxLevel: 12,
  healAtBase: 0.07,
  manaAtBase: 0.08,
};

export const CAMERA_RULES = {
  minZoom: 0.68,
  maxZoom: 1.3,
  defaultZoom: 1,
  followDamping: 4.8,
  tacticalOffset: [0, 27, 22],
  closeOffset: [0, 20, 16],
  lookAhead: 2.2,
};

export const ARENA_OBSTACLES = [
  { x: -15, z: 12, r: 1.5, type: 'rock' },
  { x: 15, z: -10, r: 1.4, type: 'rock' },
  { x: -17, z: -16, r: 1.2, type: 'tree' },
  { x: 17, z: 16, r: 1.2, type: 'tree' },
  { x: -20, z: 3, r: 1.7, type: 'rock' },
  { x: 20, z: -3, r: 1.7, type: 'rock' },
  { x: -11, z: 25, r: 1, type: 'pillar' },
  { x: 11, z: 25, r: 1, type: 'pillar' },
  { x: -11, z: -25, r: 1, type: 'pillar' },
  { x: 11, z: -25, r: 1, type: 'pillar' },
];

export const DECORATIONS = [
  { type: 'gate', x: 0, z: 27, rotation: 0, team: 'ally', scale: 1 },
  { type: 'gate', x: 0, z: -27, rotation: Math.PI, team: 'enemy', scale: 1 },
  { type: 'pillar', x: -10, z: 24, rotation: 0, team: 'ally' },
  { type: 'pillar', x: 10, z: 24, rotation: 0, team: 'ally' },
  { type: 'pillar', x: -10, z: -24, rotation: 0, team: 'enemy' },
  { type: 'pillar', x: 10, z: -24, rotation: 0, team: 'enemy' },
  { type: 'pillar', x: -14, z: 4, rotation: 0.3, team: 'neutral' },
  { type: 'pillar', x: 14, z: -4, rotation: -0.3, team: 'neutral' },
  { type: 'banner', x: -8.5, z: 20, rotation: 0.1, team: 'ally' },
  { type: 'banner', x: 8.5, z: 20, rotation: -0.1, team: 'ally' },
  { type: 'banner', x: -8.5, z: -20, rotation: 0.1, team: 'enemy' },
  { type: 'banner', x: 8.5, z: -20, rotation: -0.1, team: 'enemy' },
  { type: 'banner', x: -12, z: -2, rotation: 0.5, team: 'neutral' },
  { type: 'banner', x: 12, z: 2, rotation: -0.5, team: 'neutral' },
  { type: 'tree', x: -24, z: 20, rotation: 0, team: 'neutral' },
  { type: 'tree', x: 24, z: 20, rotation: 0, team: 'neutral' },
  { type: 'tree', x: -25, z: -8, rotation: 0, team: 'neutral' },
  { type: 'tree', x: 25, z: 8, rotation: 0, team: 'neutral' },
  { type: 'tree', x: -23, z: -25, rotation: 0, team: 'neutral' },
  { type: 'tree', x: 23, z: 25, rotation: 0, team: 'neutral' },
  { type: 'rock', x: -19, z: 27, rotation: 0.5, team: 'neutral' },
  { type: 'rock', x: 19, z: -27, rotation: -0.5, team: 'neutral' },
  { type: 'lantern', x: -5, z: 31, rotation: 0, team: 'ally' },
  { type: 'lantern', x: 5, z: 31, rotation: 0, team: 'ally' },
  { type: 'lantern', x: -5, z: -31, rotation: 0, team: 'enemy' },
  { type: 'lantern', x: 5, z: -31, rotation: 0, team: 'enemy' },
];

export const MINIMAP = {
  // Used by the CSS minimap to convert world coordinates into percentages.
  padding: 6,
  structureSize: 10,
  heroSize: 9,
  minionSize: 4,
};

export function getTeamStyle(team) {
  return TEAM_STYLE[team] || TEAM_STYLE.ally;
}

export function getStructureById(id) {
  return STRUCTURES.find((structure) => structure.id === id);
}

export function clampToArena(x, z, margin = 0) {
  const hw = ARENA.playableHalfWidth - margin;
  const hl = ARENA.playableHalfLength - margin;
  return [
    Math.max(-hw, Math.min(hw, x)),
    Math.max(-hl, Math.min(hl, z)),
  ];
}

export function worldToMinimap(x, z) {
  const left = ((x + ARENA.halfWidth) / (ARENA.halfWidth * 2)) * 100;
  const top = ((z + ARENA.halfLength) / (ARENA.halfLength * 2)) * 100;
  return {
    left: Math.max(0, Math.min(100, left)),
    top: Math.max(0, Math.min(100, top)),
  };
}
