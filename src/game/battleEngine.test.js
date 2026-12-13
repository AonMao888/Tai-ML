import { BattleEngine } from './battleEngine';
import { HEROES } from '../data/heroesData';

function run(engine, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    engine.update(1 / 60);
  }
}

test('simulation runs for several minutes without throwing', () => {
  const onMatchEnd = jest.fn();
  const engine = new BattleEngine({ playerHeroId: 'warrior', onMatchEnd });
  engine.setPlayerInput(0, -1);
  run(engine, 12);
  engine.setPlayerInput(0, 0);
  engine.castSkill(0);
  engine.castSkill(2);
  engine.issueMove(0, -8);
  run(engine, 170);
  // The AI can finish the match on its own; either way the simulation must be past the opening.
  expect(engine.time).toBeGreaterThan(60);
  expect(engine.heroes).toHaveLength(3);
  expect(engine.structures).toHaveLength(4);
  expect(engine.getSnapshot().player.heroId).toBe('warrior');
});

test('destroying the enemy core ends the match as a victory', () => {
  const onMatchEnd = jest.fn();
  const engine = new BattleEngine({ playerHeroId: 'ranger', onMatchEnd });
  const enemyCore = engine.structures.find((structure) => structure.id === 'enemy-core');
  engine._damageEntity(enemyCore, enemyCore.hp + 10, engine.player, {});
  expect(engine.ended).toBe(true);
  expect(engine.result.victory).toBe(true);
  run(engine, 2.2);
  expect(onMatchEnd).toHaveBeenCalledTimes(1);
  expect(onMatchEnd.mock.calls[0][0].reason).toBe('enemy-core');
});

test('every hero kit can be cast and snapshots stay well formed', () => {
  HEROES.forEach((hero) => {
    const engine = new BattleEngine({ playerHeroId: hero.id });
    run(engine, 5);
    engine.player.mana = 999;
    hero.skills.forEach((_, index) => {
      engine.player.skills[index].cooldownRemaining = 0;
      engine.castSkill(index);
    });
    const snapshot = engine.getSnapshot();
    expect(snapshot.skills).toHaveLength(4);
    expect(snapshot.minimap.structures).toHaveLength(4);
    expect(snapshot.player.maxHp).toBeGreaterThan(0);
  });
});
