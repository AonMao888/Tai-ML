/**
 * Shan Arena battle simulation.
 *
 * This is deliberately framework-agnostic: React Three Fiber renders the
 * entities, while this engine mutates plain objects every frame. Nothing here
 * calls setState, which keeps the 60 FPS simulation independent from the HUD's
 * slower React updates.
 */

import { HEROES, getHeroById } from '../data/heroesData';
import {
  ARENA,
  ARENA_OBSTACLES,
  BOT_RULES,
  HERO_RULES,
  LANE_WAYPOINTS,
  MINION_RULES,
  STRUCTURES,
  TEAM_STYLE,
  clampToArena,
} from '../data/arenaConfig';
import { sfx } from '../utils/soundEffects';

let nextInternalId = 1;

function uid(prefix) {
  const value = `${prefix}_${nextInternalId}`;
  nextInternalId += 1;
  return value;
}

function distance(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function angleTo(ax, az, bx, bz) {
  return Math.atan2(bx - ax, bz - az);
}

function normalize(x, z) {
  const length = Math.hypot(x, z);
  if (length < 0.0001) return { x: 0, z: 0, length: 0 };
  return { x: x / length, z: z / length, length };
}

function xpNeeded(level) {
  return HERO_RULES.xpLevelBase + (level - 1) * HERO_RULES.xpLevelGrowth;
}

export class BattleEngine {
  constructor({
    playerHeroId = 'warrior',
    onMatchEnd = () => {},
    settings = {},
    laneWaypoints = LANE_WAYPOINTS,
  } = {}) {
    this.onMatchEnd = onMatchEnd;
    this.laneWaypoints =
      Array.isArray(laneWaypoints) && laneWaypoints.length > 1 ? laneWaypoints : LANE_WAYPOINTS;
    this.time = 0;
    this.paused = false;
    this.ended = false;
    this.endNotified = false;
    this.endCountdown = 0;
    this.result = null;
    this.renderVersion = 1;
    this.projectiles = [];
    this.effects = [];
    this.popups = [];
    this.announcements = [];
    this.cameraShake = 0;
    this.cameraZoom = clamp(settings.cameraZoom || 1, 0.68, 1.3);
    this.cameraMode = settings.cameraMode || 'tactical';
    this.previewSkillIndex = -1;
    this.moveIndicator = { x: 0, z: 0, active: false, created: 0 };
    this.score = { ally: 0, enemy: 0 };
    this.waveNumber = 0;
    this.nextWaveAt = MINION_RULES.firstWaveAt;
    this.lastShrineAlert = -99;
    this.waveHornPlayed = false;
    this.stats = {
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      shrineDamage: 0,
      goldEarned: 0,
    };

    const playerHero = getHeroById(playerHeroId);
    this.player = this._createHero(playerHero, {
      team: 'ally',
      isPlayer: true,
      x: ARENA.playerSpawn[0],
      z: ARENA.playerSpawn[1],
      facing: Math.PI,
    });

    const pool = HEROES.filter((hero) => hero.id !== playerHero.id);
    const allyHero =
      pool.find((hero) => (playerHero.role === 'support' ? hero.role === 'fighter' : hero.role === 'support')) ||
      pool[0];
    const enemyPool = pool.filter((hero) => hero.id !== allyHero.id);
    const enemyHero = enemyPool.find((hero) => hero.role === 'ranger') || enemyPool[0] || HEROES[0];

    const allyBot = this._createHero(allyHero, {
      team: 'ally',
      isPlayer: false,
      x: -3.2,
      z: 30,
      facing: Math.PI,
    });
    allyBot.isAllyBot = true;
    const enemyBot = this._createHero(enemyHero, {
      team: 'enemy',
      isPlayer: false,
      x: 2.4,
      z: -30,
      facing: 0,
    });
    enemyBot.isEnemyBot = true;

    this.heroes = [this.player, allyBot, enemyBot];
    this.allyBot = allyBot;
    this.enemyBot = enemyBot;
    this.minions = [];
    this.structures = STRUCTURES.map((config) => this._createStructure(config));

    this._announce('The ancestor shrines awaken. Hold the lane.', 'info');
    this._addEffect('spawn', 0, 30, { radius: 5, color: TEAM_STYLE.ally.color, life: 1.2 });
    this._addEffect('spawn', 0, -30, { radius: 5, color: TEAM_STYLE.enemy.color, life: 1.2 });
  }

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  _createHero(heroData, { team, isPlayer, x, z, facing = 0 }) {
    const base = heroData.base;
    return {
      id: isPlayer ? 'player' : uid('bot'),
      entityType: 'hero',
      heroId: heroData.id,
      heroData,
      name: heroData.name,
      title: heroData.title,
      team,
      isPlayer,
      isBot: !isPlayer,
      x,
      z,
      radius: 0.58,
      facing,
      hp: base.maxHp,
      maxHp: base.maxHp,
      mana: base.maxMana,
      maxMana: base.maxMana,
      hpRegen: base.hpRegen,
      manaRegen: base.manaRegen,
      moveSpeed: base.moveSpeed,
      attackRange: base.attackRange,
      attackDamage: base.attackDamage,
      attackCooldownMax: base.attackCooldown,
      attackCooldown: 0,
      armor: base.armor,
      attackType: heroData.attackType,
      projectileSpeed: heroData.projectileSpeed,
      level: 1,
      xp: 0,
      gold: 0,
      alive: true,
      respawnTimer: 0,
      targetId: null,
      moveTarget: null,
      autoChase: false,
      input: { x: 0, z: 0 },
      skills: heroData.skills.map((skill) => ({ ...skill, cooldownRemaining: 0 })),
      shield: 0,
      shieldUntil: 0,
      hasteUntil: 0,
      hasteFactor: 0,
      slowedUntil: 0,
      slowFactor: 0,
      stunnedUntil: 0,
      rootedUntil: 0,
      retreating: false,
      thinkTimer: 0,
      botLaneIndex: team === 'ally' ? 0 : this.laneWaypoints.length - 1,
      botMode: 'lane',
      stats: { kills: 0, deaths: 0, assists: 0 },
      attackerHistory: {},
      lastDamagedAt: -99,
      lastAttackerId: null,
    };
  }

  _createStructure(config) {
    return {
      ...config,
      id: config.id,
      entityType: 'structure',
      maxHp: config.hp,
      alive: true,
      attackCooldownMax: config.attackCooldown || 1.4,
      attackCooldown: 0.5 + Math.random() * 0.5,
      radius: config.radius || 2.2,
      teamColor: TEAM_STYLE[config.team].color,
    };
  }

  _spawnMinion(team, kind, waveOffset) {
    const data = MINION_RULES[kind];
    const baseZ = team === 'ally' ? 28.5 : -28.5;
    const side = (waveOffset % 2 === 0 ? 1 : -1) * (0.8 + (waveOffset % 3) * 0.6);
    const minion = {
      id: uid('minion'),
      entityType: 'minion',
      team,
      kind,
      label: data.label,
      x: clamp(side + (Math.random() - 0.5) * 0.5, -2.4, 2.4),
      z: baseZ + (Math.random() - 0.5) * 1.3,
      radius: data.radius,
      facing: team === 'ally' ? Math.PI : 0,
      hp: data.hp,
      maxHp: data.hp,
      damage: data.damage,
      range: data.range,
      speed: data.speed,
      attackCooldownMax: data.attackCooldown,
      attackCooldown: 0.2 + Math.random() * 0.35,
      projectileSpeed: data.projectileSpeed || 0,
      color: data.color,
      xp: data.xp,
      gold: data.gold,
      alive: true,
      targetId: null,
      laneIndex: team === 'ally' ? 0 : this.laneWaypoints.length - 1,
      slowedUntil: 0,
      slowFactor: 0,
      stunnedUntil: 0,
      rootedUntil: 0,
    };
    this.minions.push(minion);
    this.renderVersion += 1;
    return minion;
  }

  // ---------------------------------------------------------------------------
  // Public API used by the React layer
  // ---------------------------------------------------------------------------

  setPlayerInput(x, z) {
    this.player.input.x = x;
    this.player.input.z = z;
  }

  issueMove(x, z) {
    if (!this.player.alive || this.ended) return;
    const [safeX, safeZ] = clampToArena(x, z);
    this.player.moveTarget = { x: safeX, z: safeZ };
    this.player.targetId = null;
    this.player.autoChase = false;
    this.moveIndicator = { x: safeX, z: safeZ, active: true, created: this.time };
  }

  selectEntity(id) {
    if (this.ended) return;
    const target = this._findEntityById(id);
    if (!target || !target.alive || target.team === this.player.team) return;
    this.player.targetId = id;
    this.player.autoChase = true;
    this.player.moveTarget = null;
  }

  attackCommand() {
    if (!this.player.alive || this.ended) return;
    let target = this._findEntityById(this.player.targetId);
    if (!target || !target.alive || target.team === this.player.team) {
      target = this._nearestEnemy(this.player, this.player.attackRange + 6, { includeStructures: true });
      this.player.targetId = target ? target.id : null;
    }
    if (!target) return;
    this.player.autoChase = true;
    this.player.facing = angleTo(this.player.x, this.player.z, target.x, target.z);
    if (this._inRange(this.player, target, this.player.attackRange)) {
      this._basicAttack(this.player, target);
    }
  }

  castSkill(index) {
    this._castSkill(this.player, index);
  }

  setPreviewSkill(index) {
    this.previewSkillIndex = index;
  }

  clearPreviewSkill() {
    this.previewSkillIndex = -1;
  }

  togglePause() {
    if (this.ended) return this.paused;
    this.paused = !this.paused;
    return this.paused;
  }

  setCameraZoom(zoom) {
    this.cameraZoom = clamp(zoom, 0.68, 1.3);
  }

  cycleCamera() {
    this.cameraMode = this.cameraMode === 'tactical' ? 'close' : 'tactical';
    return this.cameraMode;
  }

  surrender() {
    if (this.ended) return;
    this.paused = false;
    this._endMatch(false, 'surrender');
  }

  getRenderableEntities() {
    return [...this.heroes, ...this.structures, ...this.minions.filter((minion) => minion.alive)];
  }

  getSnapshot() {
    const player = this.player;
    const enemyCore = this.structures.find((structure) => structure.id === 'enemy-core');
    const allyCore = this.structures.find((structure) => structure.id === 'ally-core');
    const enemyTower = this.structures.find((structure) => structure.id === 'enemy-tower');
    const allyTower = this.structures.find((structure) => structure.id === 'ally-tower');
    const now = this.time;
    const activeAnnouncement = [...this.announcements]
      .reverse()
      .find((entry) => now - entry.at < entry.duration);
    const xpTarget = xpNeeded(player.level);

    return {
      time: this.time,
      paused: this.paused,
      ended: this.ended,
      result: this.result,
      waveNumber: this.waveNumber,
      nextWaveIn: Math.max(0, this.nextWaveAt - this.time),
      score: { ...this.score },
      announcement: activeAnnouncement
        ? { text: activeAnnouncement.text, tone: activeAnnouncement.tone, id: activeAnnouncement.id }
        : null,
      player: {
        heroId: player.heroId,
        name: player.name,
        title: player.title,
        hp: player.hp,
        maxHp: player.maxHp,
        mana: player.mana,
        maxMana: player.maxMana,
        level: player.level,
        xp: player.xp,
        xpTarget,
        gold: player.gold,
        alive: player.alive,
        respawnIn: Math.ceil(player.respawnTimer),
        kills: player.stats.kills,
        deaths: player.stats.deaths,
        assists: player.stats.assists,
        shield: player.shield,
        shieldMax: Math.max(1, player.shield),
        attackCooldown: player.attackCooldown,
        attackCooldownMax: player.attackCooldownMax,
        x: player.x,
        z: player.z,
        facing: player.facing,
      },
      skills: player.skills.map((skill) => ({
        id: skill.id,
        key: skill.key,
        name: skill.name,
        icon: skill.icon,
        description: skill.description,
        cooldown: skill.cooldown,
        cooldownRemaining: skill.cooldownRemaining,
        manaCost: skill.manaCost,
        ultimate: Boolean(skill.ultimate),
        ready:
          player.alive &&
          skill.cooldownRemaining <= 0.01 &&
          player.mana >= skill.manaCost &&
          now >= player.stunnedUntil,
      })),
      structures: this.structures.map((structure) => ({
        id: structure.id,
        team: structure.team,
        type: structure.type,
        label: structure.label,
        hp: structure.hp,
        maxHp: structure.maxHp,
        alive: structure.alive,
        x: structure.x,
        z: structure.z,
      })),
      cores: {
        ally: { hp: allyCore.hp, maxHp: allyCore.maxHp, alive: allyCore.alive },
        enemy: { hp: enemyCore.hp, maxHp: enemyCore.maxHp, alive: enemyCore.alive },
      },
      towers: {
        ally: { hp: allyTower.hp, maxHp: allyTower.maxHp, alive: allyTower.alive },
        enemy: { hp: enemyTower.hp, maxHp: enemyTower.maxHp, alive: enemyTower.alive },
      },
      minimap: {
        heroes: this.heroes
          .filter((hero) => hero.alive)
          .map((hero) => ({
            id: hero.id,
            team: hero.team,
            x: hero.x,
            z: hero.z,
            isPlayer: hero.isPlayer,
            heroId: hero.heroId,
          })),
        minions: this.minions
          .filter((minion) => minion.alive)
          .map((minion) => ({
            id: minion.id,
            team: minion.team,
            x: minion.x,
            z: minion.z,
            kind: minion.kind,
          })),
        structures: this.structures.map((structure) => ({
          id: structure.id,
          team: structure.team,
          type: structure.type,
          x: structure.x,
          z: structure.z,
          alive: structure.alive,
        })),
      },
      camera: { zoom: this.cameraZoom, mode: this.cameraMode },
      stats: { ...this.stats },
    };
  }

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------

  update(delta) {
    const dt = Math.min(0.05, Math.max(0, delta || 0));
    if (!dt) return;
    if (this.paused) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
      return;
    }

    if (this.ended) {
      this.endCountdown -= dt;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
      this._updateEffects(dt);
      this._updatePopups(dt);
      if (this.endCountdown <= 0 && !this.endNotified) {
        this.endNotified = true;
        this.onMatchEnd(this.result);
      }
      return;
    }

    this.time += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    this.heroes.forEach((hero) => this._updateHeroCommon(hero, dt));
    this._updatePlayer(dt);
    this.heroes.forEach((hero) => {
      if (!hero.isPlayer) this._updateBot(hero, dt);
    });
    this.minions.forEach((minion) => this._updateMinion(minion, dt));
    this.structures.forEach((structure) => this._updateStructure(structure, dt));
    this._updateProjectiles(dt);
    this._updateEffects(dt);
    this._updatePopups(dt);
    this._spawnWaves();
    this._cleanup();
  }

  _updateHeroCommon(hero, dt) {
    hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
    hero.skills.forEach((skill) => {
      skill.cooldownRemaining = Math.max(0, skill.cooldownRemaining - dt);
    });

    if (!hero.alive) {
      hero.respawnTimer = Math.max(0, hero.respawnTimer - dt);
      if (hero.respawnTimer <= 0) this._respawnHero(hero);
      return;
    }

    if (hero.shieldUntil <= this.time) hero.shield = 0;
    if (hero.slowedUntil <= this.time) hero.slowFactor = 0;
    if (hero.hasteUntil <= this.time) hero.hasteFactor = 0;

    const atBase = this._nearOwnBase(hero);
    const hpRate = hero.hpRegen + (atBase ? hero.maxHp * HERO_RULES.healAtBase : 0);
    const manaRate = hero.manaRegen + (atBase ? hero.maxMana * HERO_RULES.manaAtBase : 0);
    hero.hp = Math.min(hero.maxHp, hero.hp + hpRate * dt);
    hero.mana = Math.min(hero.maxMana, hero.mana + manaRate * dt);
  }

  _updatePlayer(dt) {
    const player = this.player;
    if (!player.alive) {
      player.input.x = 0;
      player.input.z = 0;
      return;
    }
    if (this.time < player.stunnedUntil) return;

    const root = this.time < player.rootedUntil;
    const input = normalize(player.input.x, player.input.z);
    const canMove = !root;
    let moving = false;

    if (canMove && input.length > 0.05) {
      player.moveTarget = null;
      const speed = player.moveSpeed * this._moveMultiplier(player) * dt;
      this._moveWithCollision(player, input.x, input.z, speed);
      player.facing = Math.atan2(input.x, input.z);
      moving = true;
    } else if (canMove && player.moveTarget) {
      const dx = player.moveTarget.x - player.x;
      const dz = player.moveTarget.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.28) {
        player.moveTarget = null;
      } else {
        const speed = player.moveSpeed * this._moveMultiplier(player) * dt;
        this._moveWithCollision(player, dx / dist, dz / dist, Math.min(speed, dist));
        player.facing = Math.atan2(dx, dz);
        moving = true;
      }
    }

    const target = this._findEntityById(player.targetId);
    if (target && (!target.alive || target.team === player.team)) {
      player.targetId = null;
    } else if (target) {
      const dist = distance(player.x, player.z, target.x, target.z);
      if (!moving) player.facing = angleTo(player.x, player.z, target.x, target.z);
      if (player.autoChase && canMove && !moving && dist > this._rangeOf(player, target)) {
        const speed = player.moveSpeed * this._moveMultiplier(player) * dt;
        this._moveWithCollision(player, (target.x - player.x) / dist, (target.z - player.z) / dist, speed);
      }
      if (this._inRange(player, target, player.attackRange) && player.attackCooldown <= 0) {
        this._basicAttack(player, target);
      }
    }
  }

  _updateBot(hero, dt) {
    if (!hero.alive || this.time < hero.stunnedUntil) return;
    const hpRatio = hero.hp / hero.maxHp;
    if (hpRatio < BOT_RULES.retreatHp) hero.retreating = true;
    if (hpRatio > BOT_RULES.retreatUntil) hero.retreating = false;

    hero.thinkTimer -= dt;
    const canThink = hero.thinkTimer <= 0;
    if (canThink) hero.thinkTimer = BOT_RULES.thinkInterval + Math.random() * 0.12;

    if (hero.retreating) {
      const core = this.structures.find((structure) => structure.team === hero.team && structure.type === 'core');
      if (core) {
        const dist = distance(hero.x, hero.z, core.x, core.z);
        if (dist > 5.5) {
          const dir = normalize(core.x - hero.x, core.z - hero.z);
          this._moveWithCollision(
            hero,
            dir.x,
            dir.z,
            hero.moveSpeed * this._moveMultiplier(hero) * dt,
          );
          hero.facing = Math.atan2(dir.x, dir.z);
        }
      }
      return;
    }

    const root = this.time < hero.rootedUntil;
    let target = this._findEntityById(hero.targetId);

    // A guardian should come home when a shrine is actually threatened. Keeping
    // this tied to damage (or a very close attacker) prevents bots from camping
    // their base forever while the lane is quiet.
    const homeStructures = this.structures.filter(
      (structure) => structure.team === hero.team && structure.alive,
    );
    let homeThreat = null;
    for (let i = 0; i < homeStructures.length; i += 1) {
      const structure = homeStructures[i];
      const closeThreat = this._nearestEnemy(structure, 8, { includeStructures: false });
      const damaged = structure.hp < structure.maxHp * 0.92;
      const rangedThreat = damaged
        ? this._nearestEnemy(structure, BOT_RULES.structureDefendRange, { includeStructures: false })
        : null;
      homeThreat = closeThreat || rangedThreat;
      if (homeThreat) break;
    }
    if (homeThreat) {
      hero.botMode = 'defend';
      target = homeThreat;
      hero.targetId = homeThreat.id;
    }

    if (!target || !target.alive || target.team === hero.team) {
      target = this._nearestEnemy(hero, BOT_RULES.aggroRange, { includeStructures: false });
      if (!target) {
        target = this._nearestEnemy(hero, BOT_RULES.aggroRange + 3, { includeStructures: true });
      }
      hero.targetId = target ? target.id : null;
    }

    if (target) {
      hero.botMode = 'fight';
      const dist = distance(hero.x, hero.z, target.x, target.z);
      hero.facing = angleTo(hero.x, hero.z, target.x, target.z);
      if (dist > this._rangeOf(hero, target) * 0.88 && !root) {
        const dir = normalize(target.x - hero.x, target.z - hero.z);
        this._moveWithCollision(
          hero,
          dir.x,
          dir.z,
          hero.moveSpeed * this._moveMultiplier(hero) * dt,
        );
      } else if (hero.attackCooldown <= 0) {
        this._basicAttack(hero, target);
      }
      if (canThink) this._botConsiderSkills(hero, target);
      return;
    }

    hero.botMode = 'lane';
    const laneIndex = clamp(hero.botLaneIndex, 0, this.laneWaypoints.length - 1);
    const waypoint = this.laneWaypoints[laneIndex];
    const dx = waypoint[0] - hero.x;
    const dz = waypoint[1] - hero.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.8) {
      hero.botLaneIndex += hero.team === 'ally' ? 1 : -1;
      if (hero.botLaneIndex < 0 || hero.botLaneIndex >= this.laneWaypoints.length) {
        hero.botLaneIndex = clamp(hero.botLaneIndex, 0, this.laneWaypoints.length - 1);
        const enemyCore = this.structures.find(
          (structure) => structure.team !== hero.team && structure.type === 'core',
        );
        if (enemyCore) hero.targetId = enemyCore.id;
      }
    } else if (!root) {
      const dir = normalize(dx, dz);
      this._moveWithCollision(hero, dir.x, dir.z, hero.moveSpeed * this._moveMultiplier(hero) * dt);
      hero.facing = Math.atan2(dir.x, dir.z);
    }
  }

  _botConsiderSkills(hero, target) {
    if (Math.random() > BOT_RULES.skillChance) return;
    const options = hero.skills
      .map((skill, index) => ({ skill, index }))
      .filter(({ skill }) => {
        if (skill.cooldownRemaining > 0 || hero.mana < skill.manaCost) return false;
        if (skill.type === 'heal' || skill.type === 'buff') {
          return hero.hp / hero.maxHp < 0.82 || distance(hero.x, hero.z, target.x, target.z) < 5;
        }
        return distance(hero.x, hero.z, target.x, target.z) <= (skill.range || hero.attackRange) + 1.4;
      });
    if (!options.length) return;
    const pick = options[Math.floor(Math.random() * options.length)];
    this._castSkill(hero, pick.index);
  }

  _updateMinion(minion, dt) {
    if (!minion.alive) return;
    minion.attackCooldown = Math.max(0, minion.attackCooldown - dt);
    if (minion.slowedUntil <= this.time) minion.slowFactor = 0;
    if (this.time < minion.stunnedUntil) return;
    const rooted = this.time < minion.rootedUntil;

    let target = this._findEntityById(minion.targetId);
    if (!target || !target.alive || target.team === minion.team) {
      target = this._nearestEnemy(minion, MINION_RULES.aggroRange, { includeStructures: false });
      if (!target) {
        target = this._nearestEnemy(minion, MINION_RULES.structureAggroRange, { includeStructures: true });
      }
      minion.targetId = target ? target.id : null;
    }

    if (target) {
      const dist = distance(minion.x, minion.z, target.x, target.z);
      minion.facing = angleTo(minion.x, minion.z, target.x, target.z);
      if (dist > this._rangeOf(minion, target) * 0.86 && !rooted) {
        const dir = normalize(target.x - minion.x, target.z - minion.z);
        const speed = minion.speed * this._moveMultiplier(minion) * dt;
        this._moveWithCollision(minion, dir.x, dir.z, speed);
      } else if (minion.attackCooldown <= 0) {
        minion.attackCooldown = minion.attackCooldownMax;
        if (minion.projectileSpeed > 0) {
          this._spawnProjectile({
            team: minion.team,
            source: minion,
            x: minion.x,
            z: minion.z,
            target,
            speed: minion.projectileSpeed,
            damage: minion.damage,
            radius: 0.28,
            color: minion.color,
            life: 2.4,
            kind: 'minionBolt',
          });
        } else {
          this._damageEntity(target, minion.damage, minion, { canCrit: false });
          this._addEffect('hit', target.x, target.z, {
            radius: 1,
            color: minion.color,
            life: 0.22,
          });
        }
      }
      return;
    }

    if (rooted) return;
    const laneIndex = clamp(minion.laneIndex, 0, this.laneWaypoints.length - 1);
    const waypoint = this.laneWaypoints[laneIndex];
    const dx = waypoint[0] - minion.x;
    const dz = waypoint[1] - minion.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.3) {
      minion.laneIndex += minion.team === 'ally' ? 1 : -1;
      if (minion.laneIndex < 0 || minion.laneIndex >= this.laneWaypoints.length) {
        minion.laneIndex = clamp(minion.laneIndex, 0, this.laneWaypoints.length - 1);
        const enemyCore = this.structures.find(
          (structure) => structure.team !== minion.team && structure.type === 'core',
        );
        if (enemyCore) minion.targetId = enemyCore.id;
      }
    } else {
      const dir = normalize(dx, dz);
      this._moveWithCollision(
        minion,
        dir.x,
        dir.z,
        minion.speed * this._moveMultiplier(minion) * dt,
      );
      minion.facing = Math.atan2(dir.x, dir.z);
    }
  }

  _updateStructure(structure, dt) {
    if (!structure.alive) return;
    structure.attackCooldown = Math.max(0, structure.attackCooldown - dt);
    if (structure.attackCooldown > 0) return;
    const target = this._nearestEnemy(structure, structure.attackRange, {
      includeStructures: false,
      preferMinions: true,
    });
    if (!target) return;
    structure.attackCooldown = structure.attackCooldownMax;
    this._spawnProjectile({
      team: structure.team,
      source: structure,
      x: structure.x,
      z: structure.z,
      target,
      speed: structure.projectileSpeed || 12,
      damage: structure.attackDamage,
      radius: 0.34,
      color: TEAM_STYLE[structure.team].ui,
      life: 3,
      kind: 'shrineBolt',
    });
  }

  // ---------------------------------------------------------------------------
  // Combat
  // ---------------------------------------------------------------------------

  _basicAttack(hero, target) {
    if (!target || !target.alive || hero.attackCooldown > 0 || this.time < hero.stunnedUntil) return;
    hero.attackCooldown = hero.attackCooldownMax;
    hero.facing = angleTo(hero.x, hero.z, target.x, target.z);
    if (hero.attackType === 'melee') {
      this._damageEntity(target, hero.attackDamage, hero, { canCrit: true });
      this._addEffect('slash', (hero.x + target.x) / 2, (hero.z + target.z) / 2, {
        radius: 1.2,
        color: hero.heroData?.color || '#ffd17a',
        life: 0.24,
        angle: hero.facing,
      });
      sfx.hit(false);
    } else {
      this._spawnProjectile({
        team: hero.team,
        source: hero,
        x: hero.x,
        z: hero.z,
        target,
        speed: hero.projectileSpeed || 18,
        damage: hero.attackDamage,
        radius: 0.26,
        color: hero.heroData?.secondary || hero.heroData?.color || '#ffe6a8',
        life: 2.6,
        kind: 'basicBolt',
        canCrit: true,
      });
    }
  }

  _castSkill(hero, index) {
    if (!hero || !hero.alive || this.ended) return false;
    if (this.time < hero.stunnedUntil) return false;
    const skill = hero.skills[index];
    if (!skill) return false;
    if (skill.cooldownRemaining > 0 || hero.mana < skill.manaCost) return false;

    const target = this._findEntityById(hero.targetId);
    const aim = this._getAimPoint(hero, skill, target);
    const levelScale = 1 + (hero.level - 1) * 0.055;
    const damage = (skill.damage || 0) * levelScale;
    const heal = (skill.heal || 0) * levelScale;

    hero.mana -= skill.manaCost;
    skill.cooldownRemaining = skill.cooldown;

    switch (skill.type) {
      case 'projectile': {
        const dir = normalize(aim.x - hero.x, aim.z - hero.z);
        hero.facing = Math.atan2(dir.x, dir.z);
        const projectileTarget =
          target && target.alive && target.team !== hero.team ? target : aim.target || null;
        this._spawnProjectile({
          team: hero.team,
          source: hero,
          x: hero.x,
          z: hero.z,
          target: projectileTarget,
          dirX: dir.x,
          dirZ: dir.z,
          speed: skill.speed || 16,
          damage,
          radius: skill.radius || 0.6,
          color: skill.color,
          life: (skill.range || 8) / (skill.speed || 16),
          kind: skill.fx,
          pierce: Boolean(skill.pierce),
          stun: skill.stun,
          root: skill.root,
          slow: skill.slow,
          duration: skill.duration,
        });
        break;
      }
      case 'aoe_self': {
        this._damageArea(hero, hero.x, hero.z, skill.radius, damage, {
          stun: skill.stun,
          root: skill.root,
          slow: skill.slow,
          duration: skill.duration,
        });
        this._addEffect(skill.fx || 'burst', hero.x, hero.z, {
          radius: skill.radius,
          color: skill.color,
          life: 0.55,
        });
        break;
      }
      case 'aoe_target': {
        const point = this._clampAim(hero, aim.x, aim.z, skill.range || 8);
        this._damageArea(hero, point.x, point.z, skill.radius, damage, {
          stun: skill.stun,
          root: skill.root,
          slow: skill.slow,
          duration: skill.duration,
        });
        this._addEffect(skill.fx || 'burst', point.x, point.z, {
          radius: skill.radius,
          color: skill.color,
          life: 0.8,
        });
        this._addEffect('telegraph', point.x, point.z, {
          radius: skill.radius,
          color: skill.color,
          life: 0.45,
        });
        break;
      }
      case 'dash': {
        const dir = normalize(aim.x - hero.x, aim.z - hero.z);
        hero.facing = Math.atan2(dir.x, dir.z);
        const startX = hero.x;
        const startZ = hero.z;
        this._moveWithCollision(hero, dir.x, dir.z, skill.distance || 5);
        this._damageArea(hero, hero.x, hero.z, skill.radius || 2, damage, {
          slow: skill.slow,
          duration: skill.duration,
        });
        if (skill.speedBoost) {
          hero.hasteFactor = Math.max(hero.hasteFactor, skill.speedBoost);
          hero.hasteUntil = this.time + (skill.duration || 3);
        }
        this._addEffect(skill.fx || 'dash', startX, startZ, {
          radius: 1.5,
          color: skill.color,
          life: 0.45,
          angle: hero.facing,
        });
        this._addEffect('dash', hero.x, hero.z, {
          radius: 2,
          color: skill.color,
          life: 0.5,
          angle: hero.facing,
        });
        break;
      }
      case 'buff': {
        if (skill.shield) {
          hero.shield = Math.max(hero.shield, skill.shield);
          hero.shieldUntil = this.time + (skill.duration || 3);
        }
        if (skill.speedBoost) {
          hero.hasteFactor = Math.max(hero.hasteFactor, skill.speedBoost);
          hero.hasteUntil = this.time + (skill.duration || 3);
        }
        if (heal) this._healEntity(hero, heal, hero);
        if (damage) {
          this._damageArea(hero, hero.x, hero.z, skill.radius || 3, damage, {});
        }
        this._addEffect(skill.fx || 'ward', hero.x, hero.z, {
          radius: skill.radius || 2.8,
          color: skill.color,
          life: 0.8,
        });
        break;
      }
      case 'heal': {
        this._healArea(hero, hero.x, hero.z, skill.radius || 4.5, heal, skill);
        if (damage) {
          this._damageArea(hero, hero.x, hero.z, skill.radius || 4.5, damage, {});
        }
        if (skill.shield) {
          this._shieldArea(hero, hero.x, hero.z, skill.radius || 4.5, skill.shield, skill.duration || 4);
        }
        this._addEffect(skill.fx || 'mist', hero.x, hero.z, {
          radius: skill.radius || 4.5,
          color: skill.color,
          life: 1,
        });
        break;
      }
      default:
        break;
    }

    if (skill.ultimate) {
      sfx.ultimate();
      this.cameraShake = Math.max(this.cameraShake, 0.6);
      if (hero.isPlayer) this._announce(`${hero.name} unleashes ${skill.name}!`, 'ultimate');
    } else {
      sfx.skillCast(hero.heroId === 'mage' ? 'fire' : hero.heroId === 'ranger' ? 'wind' : 'spirit');
    }
    if (hero.isPlayer) {
      this._addEffect('cast', hero.x, hero.z, {
        radius: 1.4,
        color: skill.color,
        life: 0.35,
      });
    }
    return true;
  }

  _getAimPoint(hero, skill, target) {
    if (target && target.alive && target.team !== hero.team) {
      return { x: target.x, z: target.z, target };
    }
    const dirX = Math.sin(hero.facing);
    const dirZ = Math.cos(hero.facing);
    const distanceAhead = Math.min(skill.range || 6, 6.5);
    return { x: hero.x + dirX * distanceAhead, z: hero.z + dirZ * distanceAhead, target: null };
  }

  _clampAim(hero, x, z, range) {
    const dx = x - hero.x;
    const dz = z - hero.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= range) {
      const [sx, sz] = clampToArena(x, z);
      return { x: sx, z: sz };
    }
    const [sx, sz] = clampToArena(hero.x + (dx / dist) * range, hero.z + (dz / dist) * range);
    return { x: sx, z: sz };
  }

  _damageArea(hero, x, z, radius, amount, { stun, root, slow, duration } = {}) {
    if (!amount) return;
    this._enemyEntities(hero.team, true).forEach((target) => {
      if (!target.alive) return;
      if (distance(x, z, target.x, target.z) > radius + (target.radius || 0.4) * 0.65) return;
      this._damageEntity(target, amount, hero, { canCrit: false });
      this._applyControl(target, { stun, root, slow, duration });
    });
  }

  _healArea(hero, x, z, radius, amount, skill) {
    this._alliedEntities(hero.team).forEach((target) => {
      if (!target.alive || target.entityType !== 'hero') return;
      if (distance(x, z, target.x, target.z) > radius + 0.8) return;
      if (amount) this._healEntity(target, amount, hero);
      if (skill?.speedBoost) {
        target.hasteFactor = Math.max(target.hasteFactor, skill.speedBoost);
        target.hasteUntil = this.time + (skill.duration || 3);
      }
    });
  }

  _shieldArea(hero, x, z, radius, amount, duration) {
    this._alliedEntities(hero.team).forEach((target) => {
      if (!target.alive || target.entityType !== 'hero') return;
      if (distance(x, z, target.x, target.z) > radius + 0.8) return;
      target.shield = Math.max(target.shield, amount);
      target.shieldUntil = Math.max(target.shieldUntil, this.time + duration);
    });
  }

  _applyControl(target, { stun, root, slow, duration } = {}) {
    if (!target || target.entityType === 'structure') return;
    const length = duration || 1;
    if (stun) target.stunnedUntil = Math.max(target.stunnedUntil || 0, this.time + stun);
    if (root) target.rootedUntil = Math.max(target.rootedUntil || 0, this.time + root);
    if (slow) {
      target.slowedUntil = Math.max(target.slowedUntil || 0, this.time + length);
      target.slowFactor = Math.max(target.slowFactor || 0, slow);
    }
  }

  _damageEntity(target, rawAmount, source, { canCrit = false } = {}) {
    if (!target || !target.alive || rawAmount <= 0) return 0;
    let amount = rawAmount;
    if (target.entityType === 'hero' && target.armor) amount *= 1 - target.armor;
    // Lane minions chip at shrines, but should not melt the whole base alone.
    if (target.entityType === 'structure' && source?.entityType === 'minion') amount *= 0.68;
    let crit = false;
    if (canCrit && Math.random() < 0.12) {
      crit = true;
      amount *= 1.55;
    }
    if (target.shield > 0 && target.shieldUntil > this.time) {
      const absorbed = Math.min(target.shield, amount);
      target.shield -= absorbed;
      amount -= absorbed;
    }
    amount = Math.max(0, amount);
    target.hp = Math.max(0, target.hp - amount);

    if (target.entityType === 'hero') {
      target.lastDamagedAt = this.time;
      target.lastAttackerId = source?.id || null;
      if (source?.entityType === 'hero') {
        target.attackerHistory[source.id] = this.time;
      }
    }

    if (source?.isPlayer) {
      this.stats.damageDealt += amount;
      if (target.entityType === 'structure') this.stats.shrineDamage += amount;
    }
    if (target.isPlayer) this.stats.damageTaken += amount;

    const height = target.entityType === 'structure' ? (target.type === 'core' ? 7 : 5) : target.entityType === 'hero' ? 2.5 : 1.5;
    this._addPopup(
      target.x,
      target.z,
      `${crit ? '✦ ' : ''}${Math.round(amount)}`,
      crit ? 'crit' : target.entityType === 'hero' && target.isPlayer ? 'taken' : 'damage',
      height,
    );

    if (target.entityType === 'structure') {
      this._handleStructureAlert(target);
    }

    if (target.hp <= 0) {
      if (target.entityType === 'hero') this._handleHeroDeath(target, source);
      else if (target.entityType === 'minion') this._handleMinionDeath(target, source);
      else if (target.entityType === 'structure') this._handleStructureDeath(target, source);
    }
    return amount;
  }

  _healEntity(target, amount, source) {
    if (!target || !target.alive || target.hp >= target.maxHp) return;
    const actual = Math.min(amount, target.maxHp - target.hp);
    target.hp += actual;
    this._addPopup(target.x, target.z, `+${Math.round(actual)}`, 'heal', target.entityType === 'hero' ? 2.4 : 1.4);
    if (source?.isPlayer) this.stats.healingDone += actual;
    this._addEffect('heal', target.x, target.z, {
      radius: 1.1,
      color: '#93f7ca',
      life: 0.5,
    });
  }

  _handleHeroDeath(target, source) {
    target.alive = false;
    target.hp = 0;
    target.shield = 0;
    target.stats.deaths += 1;
    target.stunnedUntil = 0;
    target.rootedUntil = 0;
    target.slowedUntil = 0;
    target.targetId = null;
    target.moveTarget = null;
    target.input.x = 0;
    target.input.z = 0;
    target.respawnTimer = target.isPlayer
      ? HERO_RULES.respawnBase + target.level * HERO_RULES.respawnPerLevel
      : BOT_RULES.respawnTime;
    this.score[target.team === 'ally' ? 'enemy' : 'ally'] += 1;
    this.renderVersion += 1;
    this._addEffect('death', target.x, target.z, {
      radius: 3,
      color: TEAM_STYLE[target.team].color,
      life: 1.1,
    });
    this.cameraShake = Math.max(this.cameraShake, target.isPlayer ? 0.8 : 0.25);

    const killerHero = source?.entityType === 'hero' ? source : null;
    const assists = Object.entries(target.attackerHistory || {})
      .filter(([id, at]) => this.time - at < 8 && (!killerHero || id !== killerHero.id))
      .map(([id]) => this.heroes.find((hero) => hero.id === id))
      .filter(Boolean);

    if (killerHero) {
      killerHero.stats.kills += 1;
      this._grantXp(killerHero, 90 + target.level * 12);
      killerHero.gold += 45 + target.level * 6;
    }
    assists.forEach((hero) => {
      hero.stats.assists += 1;
      this._grantXp(hero, 45);
      hero.gold += 18;
    });

    if (target.isPlayer) {
      this._announce(`You have fallen. Returning in ${Math.ceil(target.respawnTimer)}s.`, 'danger');
      sfx.hit(true);
    } else if (target.team === 'enemy') {
      if (killerHero?.isPlayer) this._announce(`You slew ${target.name}.`, 'success');
      else if (assists.some((hero) => hero.isPlayer)) this._announce(`Assist: ${target.name} defeated.`, 'success');
      else this._announce(`${target.name} was defeated.`, 'info');
    } else if (target.team === 'ally') {
      this._announce(`${target.name} has fallen.`, 'danger');
    }
    target.attackerHistory = {};
  }

  _handleMinionDeath(target, source) {
    target.alive = false;
    this.renderVersion += 1;
    this._addEffect('death', target.x, target.z, {
      radius: 1.3,
      color: TEAM_STYLE[target.team].color,
      life: 0.5,
    });
    if (source?.entityType === 'hero') {
      this._grantXp(source, target.xp);
      source.gold += target.gold;
      if (source.isPlayer) this.stats.goldEarned += target.gold;
    }
    this._shareMinionXp(target);
  }

  _shareMinionXp(target) {
    this.heroes.forEach((hero) => {
      if (!hero.alive || hero.team === target.team) return;
      if (distance(hero.x, hero.z, target.x, target.z) > HERO_RULES.xpShareRadius) return;
      this._grantXp(hero, Math.round(target.xp * 0.3));
    });
  }

  _handleStructureDeath(target, source) {
    target.alive = false;
    target.hp = 0;
    this.renderVersion += 1;
    this._addEffect('shrineBreak', target.x, target.z, {
      radius: target.type === 'core' ? 9 : 5,
      color: TEAM_STYLE[target.team].color,
      life: 1.6,
    });
    this.cameraShake = Math.max(this.cameraShake, target.type === 'core' ? 1.2 : 0.55);
    sfx.shrineDestroyed();
    if (source?.entityType === 'hero') {
      this._grantXp(source, target.type === 'core' ? 180 : 80);
      source.gold += target.type === 'core' ? 90 : 40;
    }

    if (target.type === 'core') {
      const victory = target.team === 'enemy';
      this._announce(
        victory ? 'The Ember Ancestor Shrine has fallen!' : 'The Dawn Ancestor Shrine has fallen.',
        victory ? 'success' : 'danger',
      );
      this._endMatch(victory, victory ? 'enemy-core' : 'ally-core');
    } else {
      this._announce(
        `${target.label} has been destroyed.`,
        target.team === 'enemy' ? 'success' : 'danger',
      );
    }
  }

  _handleStructureAlert(structure) {
    if (this.time - this.lastShrineAlert < 9) return;
    if (structure.hp / structure.maxHp > 0.55) return;
    this.lastShrineAlert = this.time;
    sfx.shrineAlert();
    this._announce(
      structure.team === 'ally'
        ? `${structure.label} is under siege!`
        : `${structure.label} is faltering!`,
      structure.team === 'ally' ? 'danger' : 'success',
    );
  }

  _endMatch(victory, reason) {
    if (this.ended) return;
    this.ended = true;
    this.paused = false;
    this.endCountdown = 1.9;
    this.result = {
      victory,
      reason,
      duration: this.time,
      heroId: this.player.heroId,
      heroName: this.player.name,
      kills: this.player.stats.kills,
      deaths: this.player.stats.deaths,
      assists: this.player.stats.assists,
      level: this.player.level,
      gold: this.player.gold,
      damageDealt: Math.round(this.stats.damageDealt),
      damageTaken: Math.round(this.stats.damageTaken),
      healingDone: Math.round(this.stats.healingDone),
      shrineDamage: Math.round(this.stats.shrineDamage),
      score: { ...this.score },
    };
    this._announce(victory ? 'Victory! The Ember Shrine is silent.' : 'Defeat. The Dawn Shrine has fallen.', victory ? 'success' : 'danger');
    if (victory) sfx.victory();
    else sfx.defeat();
  }

  // ---------------------------------------------------------------------------
  // Projectiles, effects and rewards
  // ---------------------------------------------------------------------------

  _spawnProjectile({
    team,
    source,
    x,
    z,
    target = null,
    dirX = 0,
    dirZ = 1,
    speed = 15,
    damage = 10,
    radius = 0.3,
    color = '#ffe6a8',
    life = 2,
    kind = 'bolt',
    pierce = false,
    stun,
    root,
    slow,
    duration,
    canCrit = false,
  }) {
    const direction = normalize(dirX, dirZ);
    const projectile = {
      id: uid('projectile'),
      team,
      source,
      x,
      z,
      targetId: target?.id || null,
      dirX: direction.length ? direction.x : 0,
      dirZ: direction.length ? direction.z : 1,
      speed,
      damage,
      radius,
      color,
      life,
      maxLife: life,
      kind,
      pierce,
      hitIds: [],
      stun,
      root,
      slow,
      duration,
      canCrit,
    };
    this.projectiles.push(projectile);
    return projectile;
  }

  _updateProjectiles(dt) {
    const survivors = [];
    this.projectiles.forEach((projectile) => {
      projectile.life -= dt;
      if (projectile.life <= 0) return;

      const target = this._findEntityById(projectile.targetId);
      if (target && target.alive && target.team !== projectile.team) {
        const dir = normalize(target.x - projectile.x, target.z - projectile.z);
        projectile.dirX = dir.x;
        projectile.dirZ = dir.z;
      }

      projectile.x += projectile.dirX * projectile.speed * dt;
      projectile.z += projectile.dirZ * projectile.speed * dt;

      let consumed = false;
      for (let i = 0; i < this.heroes.length && !consumed; i += 1) {
        consumed = this._projectileHit(projectile, this.heroes[i]);
      }
      for (let i = 0; i < this.minions.length && !consumed; i += 1) {
        consumed = this._projectileHit(projectile, this.minions[i]);
      }
      for (let i = 0; i < this.structures.length && !consumed; i += 1) {
        consumed = this._projectileHit(projectile, this.structures[i]);
      }
      if (!consumed) survivors.push(projectile);
    });
    this.projectiles = survivors;
  }

  _projectileHit(projectile, candidate) {
    if (!candidate || !candidate.alive || candidate.team === projectile.team) return false;
    if (projectile.hitIds.includes(candidate.id)) return false;
    const hitRadius = projectile.radius + (candidate.radius || 0.4);
    if (distance(projectile.x, projectile.z, candidate.x, candidate.z) > hitRadius) return false;

    this._damageEntity(candidate, projectile.damage, projectile.source, {
      canCrit: projectile.canCrit,
    });
    this._applyControl(candidate, {
      stun: projectile.stun,
      root: projectile.root,
      slow: projectile.slow,
      duration: projectile.duration,
    });
    this._addEffect('impact', candidate.x, candidate.z, {
      radius: Math.max(0.7, projectile.radius * 2.2),
      color: projectile.color,
      life: 0.32,
    });
    projectile.hitIds.push(candidate.id);
    return !projectile.pierce;
  }

  _addEffect(kind, x, z, { radius = 1, color = '#fff', life = 0.5, angle = 0 } = {}) {
    this.effects.push({
      id: uid('fx'),
      kind,
      x,
      z,
      radius,
      color,
      life,
      maxLife: life,
      angle,
    });
    if (this.effects.length > 80) this.effects.splice(0, this.effects.length - 80);
  }

  _updateEffects(dt) {
    this.effects.forEach((effect) => {
      effect.life -= dt;
    });
    this.effects = this.effects.filter((effect) => effect.life > 0);
  }

  _addPopup(x, z, text, kind = 'damage', height = 2) {
    this.popups.push({
      id: uid('popup'),
      x,
      z,
      y: height,
      text,
      kind,
      life: 1.1,
      maxLife: 1.1,
    });
    if (this.popups.length > 36) this.popups.splice(0, this.popups.length - 36);
  }

  _updatePopups(dt) {
    this.popups.forEach((popup) => {
      popup.life -= dt;
      popup.y += dt * 1.15;
    });
    this.popups = this.popups.filter((popup) => popup.life > 0);
  }

  _grantXp(hero, amount) {
    if (!hero || !hero.alive || !amount) return;
    hero.xp += amount;
    while (hero.level < HERO_RULES.maxLevel && hero.xp >= xpNeeded(hero.level)) {
      hero.xp -= xpNeeded(hero.level);
      hero.level += 1;
      hero.maxHp += 42;
      hero.maxMana += 16;
      hero.attackDamage += 4;
      hero.hp = Math.min(hero.maxHp, hero.hp + 90);
      hero.mana = Math.min(hero.maxMana, hero.mana + 45);
      this._addEffect('level', hero.x, hero.z, {
        radius: 2.5,
        color: hero.heroData.secondary,
        life: 0.9,
      });
      if (hero.isPlayer) {
        sfx.levelUp();
        this._announce(`Level ${hero.level}! Your legend grows.`, 'success');
      }
    }
  }

  _respawnHero(hero) {
    const core = this.structures.find((structure) => structure.team === hero.team && structure.type === 'core');
    const baseX = core ? core.x : 0;
    const baseZ = core ? core.z + (hero.team === 'ally' ? -2 : 2) : hero.team === 'ally' ? 30 : -30;
    hero.x = baseX + (Math.random() - 0.5) * ARENA.respawnJitter * 2;
    hero.z = baseZ + (Math.random() - 0.5) * 1.5;
    hero.hp = hero.maxHp;
    hero.mana = hero.maxMana;
    hero.alive = true;
    hero.shield = 0;
    hero.stunnedUntil = 0;
    hero.rootedUntil = 0;
    hero.slowedUntil = 0;
    hero.hasteUntil = 0;
    hero.targetId = null;
    hero.moveTarget = null;
    hero.respawnTimer = 0;
    hero.attackCooldown = 0;
    hero.retreating = false;
    hero.botLaneIndex = hero.team === 'ally' ? 0 : this.laneWaypoints.length - 1;
    hero.input.x = 0;
    hero.input.z = 0;
    this.renderVersion += 1;
    this._addEffect('spawn', hero.x, hero.z, {
      radius: 2.5,
      color: TEAM_STYLE[hero.team].color,
      life: 0.9,
    });
    if (hero.isPlayer) this._announce('You return to the Dawn Shrine.', 'info');
  }

  // ---------------------------------------------------------------------------
  // Waves, movement and spatial helpers
  // ---------------------------------------------------------------------------

  _spawnWaves() {
    if (this.time < this.nextWaveAt) return;
    this.waveNumber += 1;
    const siege = this.waveNumber % MINION_RULES.siegeEvery === 0;
    ['ally', 'enemy'].forEach((team) => {
      const aliveForTeam = this.minions.filter((minion) => minion.alive && minion.team === team).length;
      let offset = 0;
      const spawn = (kind) => {
        if (aliveForTeam + offset >= MINION_RULES.maxPerTeam) return;
        this._spawnMinion(team, kind, offset + this.waveNumber);
        offset += 1;
      };
      for (let i = 0; i < MINION_RULES.perWave.melee; i += 1) spawn('melee');
      for (let i = 0; i < MINION_RULES.perWave.ranged; i += 1) spawn('ranged');
      if (siege) spawn('siege');
    });
    this.nextWaveAt += MINION_RULES.spawnInterval;
    if (!this.waveHornPlayed || this.waveNumber % 2 === 0) {
      sfx.waveHorn();
      this.waveHornPlayed = true;
    }
    this._announce(`Wave ${this.waveNumber} marches from both shrines.`, 'info');
  }

  _moveWithCollision(entity, dirX, dirZ, distanceToMove) {
    if (distanceToMove <= 0) return;
    const dir = normalize(dirX, dirZ);
    if (!dir.length) return;
    let x = entity.x + dir.x * distanceToMove;
    let z = entity.z + dir.z * distanceToMove;
    [x, z] = clampToArena(x, z, 0.4);

    for (let i = 0; i < ARENA_OBSTACLES.length; i += 1) {
      const obstacle = ARENA_OBSTACLES[i];
      const minDist = obstacle.r + entity.radius * 0.55;
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.0001) {
        x = obstacle.x + (dx / dist) * minDist;
        z = obstacle.z + (dz / dist) * minDist;
      }
    }

    for (let i = 0; i < this.structures.length; i += 1) {
      const structure = this.structures[i];
      if (!structure.alive) continue;
      const minDist = structure.radius + entity.radius * 0.75;
      const dx = x - structure.x;
      const dz = z - structure.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.0001) {
        x = structure.x + (dx / dist) * minDist;
        z = structure.z + (dz / dist) * minDist;
      }
    }

    [x, z] = clampToArena(x, z, 0.4);
    entity.x = x;
    entity.z = z;
  }

  _moveMultiplier(entity) {
    let multiplier = 1;
    if (this.time < entity.hasteUntil) multiplier += entity.hasteFactor || 0;
    if (this.time < entity.slowedUntil) multiplier *= 1 - (entity.slowFactor || 0);
    return Math.max(0.25, multiplier);
  }

  _rangeOf(source, target) {
    return source.attackRange || source.range || 2;
  }

  _inRange(source, target, range) {
    const targetRadius = target.radius || 0.4;
    return distance(source.x, source.z, target.x, target.z) <= range + targetRadius * 0.7;
  }

  _findEntityById(id) {
    if (!id) return null;
    return (
      this.heroes.find((entity) => entity.id === id) ||
      this.minions.find((entity) => entity.id === id) ||
      this.structures.find((entity) => entity.id === id) ||
      null
    );
  }

  _enemyEntities(team, includeStructures = false) {
    const list = [
      ...this.heroes.filter((entity) => entity.team !== team && entity.alive),
      ...this.minions.filter((entity) => entity.team !== team && entity.alive),
    ];
    if (includeStructures) {
      list.push(...this.structures.filter((entity) => entity.team !== team && entity.alive));
    }
    return list;
  }

  _alliedEntities(team) {
    return [
      ...this.heroes.filter((entity) => entity.team === team && entity.alive),
      ...this.minions.filter((entity) => entity.team === team && entity.alive),
      ...this.structures.filter((entity) => entity.team === team && entity.alive),
    ];
  }

  _nearestEnemy(source, range, { includeStructures = false, preferMinions = false } = {}) {
    let best = null;
    let bestScore = Infinity;
    const consider = (target, priorityOffset = 0) => {
      if (!target || !target.alive || target.team === source.team) return;
      const dist = distance(source.x, source.z, target.x, target.z);
      if (dist > range + (target.radius || 0.4) * 0.7) return;
      const score = dist + priorityOffset;
      if (score < bestScore) {
        bestScore = score;
        best = target;
      }
    };

    for (let i = 0; i < this.heroes.length; i += 1) consider(this.heroes[i]);
    for (let i = 0; i < this.minions.length; i += 1) {
      consider(this.minions[i], preferMinions ? -2 : 0);
    }
    if (includeStructures) {
      for (let i = 0; i < this.structures.length; i += 1) consider(this.structures[i]);
    }
    return best;
  }

  _nearOwnBase(hero) {
    const core = this.structures.find((structure) => structure.team === hero.team && structure.type === 'core');
    if (!core) return false;
    return distance(hero.x, hero.z, core.x, core.z) < 9;
  }

  _announce(text, tone = 'info') {
    this.announcements.push({
      id: uid('announce'),
      text,
      tone,
      at: this.time,
      duration: tone === 'ultimate' ? 2.4 : 3.2,
    });
    if (this.announcements.length > 8) this.announcements.shift();
  }

  _cleanup() {
    this.minions = this.minions.filter((minion) => minion.alive);
  }
}

export default BattleEngine;
