import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { HEROES, getHeroById } from '../../data/heroesData';
import { ARENA_THEMES, getArenaTheme } from '../../data/arenaThemes';
import { HeroModel } from '../three/ModelAsset';
import { soundEffects } from '../../utils/soundEffects';

const SPECIALTIES = {
  fighter: 'Duelist',
  mage: 'Burst / Control',
  ranger: 'Marksman',
  support: 'Healing / Utility',
};

function CameraFocus() {
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(0, 0.9, 0);
  }, [camera]);
  return null;
}

function HeroShowcase({ hero }) {
  const turntable = useRef();
  const sigil = useRef();
  const orbit = useRef();
  const sparks = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        return {
          angle,
          radius: 1.25 + (index % 3) * 0.22,
          y: 0.1 + (index % 5) * 0.25,
          size: 0.025 + (index % 4) * 0.009,
        };
      }),
    [],
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (turntable.current) {
      turntable.current.rotation.y = Math.sin(time * 0.32) * 0.22;
      turntable.current.position.y = -0.53 + Math.sin(time * 1.25) * 0.018;
    }
    if (sigil.current) sigil.current.rotation.y = time * 0.16;
    if (orbit.current) orbit.current.rotation.y = time * 0.22;
  });

  return (
    <>
      <CameraFocus />
      <ambientLight intensity={0.95} color="#b8d3c1" />
      <directionalLight position={[3.5, 6, 4]} intensity={2.2} color="#ffe7b0" />
      <pointLight position={[-3, 2.4, 2.2]} color={hero.color} intensity={10} distance={10} />
      <pointLight position={[2.8, 1.2, -1.4]} color={hero.secondary} intensity={7} distance={8} />

      {/* Shan gate backdrop */}
      <group position={[0, -0.6, -2.2]}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 2.35, 0, 0]}>
            <mesh position={[0, 1.65, 0]}>
              <cylinderGeometry args={[0.13, 0.2, 3.3, 8]} />
              <meshStandardMaterial color="#4f4a3e" roughness={0.9} />
            </mesh>
            <mesh position={[0, 3.3, 0]}>
              <boxGeometry args={[0.5, 0.18, 0.5]} />
              <meshStandardMaterial color="#d8b86b" metalness={0.45} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <cylinderGeometry args={[0.34, 0.44, 0.12, 8]} />
              <meshStandardMaterial color="#35382f" roughness={0.95} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 3.3, 0]}>
          <torusGeometry args={[2.35, 0.065, 8, 48, Math.PI]} />
          <meshStandardMaterial color="#d8b86b" metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.7, 0.04]}>
          <planeGeometry args={[0.6, 1.1]} />
          <meshStandardMaterial color={hero.color} transparent opacity={0.82} side={2} />
        </mesh>
      </group>

      {/* Dais */}
      <group ref={sigil} position={[0, -0.68, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <cylinderGeometry args={[1.7, 1.93, 0.34, 48]} />
          <meshStandardMaterial color="#18231f" roughness={0.72} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[1.38, 1.58, 0.18, 48]} />
          <meshStandardMaterial color="#26362f" roughness={0.78} metalness={0.18} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.145, 0]}>
          <ringGeometry args={[1.02, 1.26, 64]} />
          <meshBasicMaterial color={hero.secondary} transparent opacity={0.78} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
          <ringGeometry args={[0.52, 0.62, 48]} />
          <meshBasicMaterial color={hero.color} transparent opacity={0.72} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
          <circleGeometry args={[0.97, 48]} />
          <meshStandardMaterial color="#09110f" emissive={hero.color} emissiveIntensity={0.16} />
        </mesh>
      </group>

      <group ref={turntable} position={[0, -0.53, 0]}>
        <HeroModel hero={hero} team="ally" />
      </group>

      {/* Floating spirit motes around the pedestal */}
      <group ref={orbit}>
        {sparks.map((spark, index) => (
          <mesh
            key={index}
            position={[
              Math.cos(spark.angle) * spark.radius,
              spark.y,
              Math.sin(spark.angle) * spark.radius,
            ]}
          >
            <sphereGeometry args={[spark.size, 6, 6]} />
            <meshBasicMaterial
              color={index % 2 ? hero.secondary : hero.color}
              transparent
              opacity={0.8}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}

function DifficultyPips({ difficulty }) {
  return (
    <span className="difficulty-pips" aria-label={`Difficulty ${difficulty} of 3`}>
      {[1, 2, 3].map((pip) => (
        <i key={pip} className={pip <= difficulty ? 'filled' : ''} />
      ))}
    </span>
  );
}

function AttributeMeter({ label, value, max, color }) {
  const percent = Math.max(5, Math.min(100, (value / max) * 100));
  return (
    <div className="attribute-meter">
      <div className="attribute-meter-label">
        <span>{label}</span>
        <strong>{Math.round(value)}</strong>
      </div>
      <div className="attribute-meter-track">
        <i style={{ width: `${percent}%`, background: color }} />
      </div>
    </div>
  );
}

function ResourceChip({ label, value }) {
  return (
    <div className="resource-chip">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

export default function HeroSelectModal({
  selectedHeroId,
  onSelectHero,
  selectedArenaId,
  onSelectArena,
  onStart,
  matchStats,
  settings,
  onToggleMute,
  onResetProgress,
}) {
  const hero = getHeroById(selectedHeroId);
  const selectedArena = getArenaTheme(selectedArenaId);
  const [infoTab, setInfoTab] = useState('attributes');
  const [activeSkillIndex, setActiveSkillIndex] = useState(0);

  useEffect(() => {
    setActiveSkillIndex(0);
  }, [selectedHeroId]);

  const activeSkill = hero.skills[activeSkillIndex] || hero.skills[0];
  const favoriteHero = useMemo(
    () => (matchStats?.favoriteHero ? getHeroById(matchStats.favoriteHero) : null),
    [matchStats?.favoriteHero],
  );
  const winRate =
    matchStats?.matches > 0 ? Math.round((matchStats.wins / matchStats.matches) * 100) : 0;

  const chooseHero = (id) => {
    soundEffects.init();
    soundEffects.click();
    onSelectHero(id);
  };

  const cycleHero = (direction) => {
    const index = HEROES.findIndex((option) => option.id === hero.id);
    const next = (index + direction + HEROES.length) % HEROES.length;
    chooseHero(HEROES[next].id);
  };

  const start = () => {
    soundEffects.init();
    soundEffects.click();
    onStart();
  };

  const chooseArena = (arenaId) => {
    soundEffects.init();
    soundEffects.click();
    onSelectArena(arenaId);
  };

  const handleReset = () => {
    soundEffects.click();
    onResetProgress();
  };

  return (
    <div className="hero-select-screen showcase-screen">
      <div className="hero-select-ambient" />
      <div className="showcase-backdrop" style={{ '--hero-color': hero.color, '--hero-accent': hero.secondary }} />

      <header className="showcase-topbar">
        <div className="showcase-identity">
          <span className="showcase-crest">✧</span>
          <div className="showcase-identity-copy">
            <small>SHAN ARENA · HERITAGE CLASH</small>
            <strong>{hero.name}</strong>
            <em>{hero.title}</em>
          </div>
        </div>
        <label className="arena-room-quick">
          <span>ARENA</span>
          <select value={selectedArena.id} onChange={(event) => chooseArena(event.target.value)}>
            {ARENA_THEMES.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
        <div className="showcase-resources">
          <ResourceChip label="RECORD" value={`${matchStats?.wins || 0}W / ${matchStats?.losses || 0}L`} />
          <ResourceChip label="WIN RATE" value={`${winRate}%`} />
          <ResourceChip label="FAVORITE" value={favoriteHero ? favoriteHero.name : 'Untested'} />
          <button className="resource-chip resource-sound" onClick={onToggleMute}>
            <small>AUDIO</small>
            <strong>{settings?.muted ? '◌ SOUND OFF' : '◉ SOUND ON'}</strong>
          </button>
        </div>
      </header>

      <main className="showcase-layout">
        <aside className="showcase-left-panel" style={{ '--hero-color': hero.color }}>
          <div className="showcase-panel-title">
            <span>HERO PROFILE</span>
            <strong>{hero.roleLabel}</strong>
          </div>

          <div className="attribute-summary">
            <div><span>Role</span><strong>{hero.roleLabel}</strong></div>
            <div><span>Specialty</span><strong>{SPECIALTIES[hero.role]}</strong></div>
            <div><span>Reach</span><strong>{hero.attackType === 'melee' ? 'Melee' : 'Ranged'}</strong></div>
            <div><span>Difficulty</span><DifficultyPips difficulty={hero.difficulty} /></div>
          </div>

          <div className="attribute-meters">
            <AttributeMeter label="Durability" value={hero.base.maxHp} max={900} color={hero.color} />
            <AttributeMeter label="Offense" value={hero.base.attackDamage} max={65} color={hero.secondary} />
            <AttributeMeter label="Ability Effects" value={hero.base.maxMana} max={400} color="#76d6f4" />
            <AttributeMeter label="Mobility" value={hero.base.moveSpeed} max={8.2} color="#83e9c1" />
          </div>

          <div className="arena-room-picker">
            <div className="arena-room-heading">
              <span>ARENA ROOM</span>
              <strong>{selectedArena.name}</strong>
            </div>
            <div className="arena-room-grid">
              {ARENA_THEMES.map((room) => (
                <button
                  key={room.id}
                  className={`arena-room-card ${room.id === selectedArena.id ? 'selected' : ''}`}
                  style={{
                    '--room-ground': room.ground,
                    '--room-accent': room.accent,
                    '--room-glow': room.accent2,
                  }}
                  onClick={() => chooseArena(room.id)}
                  aria-pressed={room.id === selectedArena.id}
                >
                  <span className="arena-room-glyph">
                    <img src={room.sign} alt="" draggable={false} />
                  </span>
                  <span className="arena-room-copy">
                    <strong>{room.name}</strong>
                    <small>{room.shortName}</small>
                  </span>
                </button>
              ))}
            </div>
            <p className="arena-room-description">{selectedArena.description}</p>
          </div>

          <div className="showcase-tabs">
            <button
              className={infoTab === 'attributes' ? 'active' : ''}
              onClick={() => setInfoTab('attributes')}
            >
              ◈ Attributes
            </button>
            <button
              className={infoTab === 'background' ? 'active' : ''}
              onClick={() => setInfoTab('background')}
            >
              ☾ Background
            </button>
          </div>

          <div className="showcase-tab-body">
            {infoTab === 'attributes' ? (
              <>
                <div className="attribute-stat-grid">
                  <div><span>Vitality</span><strong>{hero.base.maxHp}</strong></div>
                  <div><span>Spirit</span><strong>{hero.base.maxMana}</strong></div>
                  <div><span>Power</span><strong>{hero.base.attackDamage}</strong></div>
                  <div><span>Reach</span><strong>{hero.base.attackRange}</strong></div>
                </div>
                <p>
                  {hero.tagline} Click any ability on the right to read its full effect before
                  entering the arena.
                </p>
              </>
            ) : (
              <>
                <p>{hero.lore}</p>
                <blockquote>“{hero.tagline}”</blockquote>
                <div className="heritage-mini-note">
                  <span>{selectedArena.glyph}</span>
                  <p>{selectedArena.description}</p>
                </div>
              </>
            )}
          </div>
        </aside>

        <section className="showcase-center" style={{ '--hero-color': hero.color, '--hero-accent': hero.secondary }}>
          <div className="showcase-frame">
            <span className="frame-corner top-left" />
            <span className="frame-corner top-right" />
            <span className="frame-corner bottom-left" />
            <span className="frame-corner bottom-right" />
            <Canvas
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: true }}
              camera={{ position: [0, 1.6, 5.9], fov: 36 }}
            >
              <HeroShowcase hero={hero} />
            </Canvas>
            <div className="showcase-frame-overlay">
              <span className="stage-kicker">LIVE SPIRIT</span>
              <span className="stage-role-badge">
                <i>{hero.glyph}</i>
                {hero.roleLabel}
              </span>
            </div>
            <button className="stage-arrow previous" onClick={() => cycleHero(-1)} aria-label="Previous hero">
              ‹
            </button>
            <button className="stage-arrow next" onClick={() => cycleHero(1)} aria-label="Next hero">
              ›
            </button>
          </div>

          <div className="showcase-nameplate">
            <div>
              <small>{hero.title}</small>
              <h2>{hero.name}</h2>
            </div>
            <DifficultyPips difficulty={hero.difficulty} />
          </div>
          <blockquote className="showcase-quote">“{hero.tagline}”</blockquote>
        </section>

        <aside className="showcase-right-panel">
          <div className="showcase-panel-title">
            <span>GUARDIANS</span>
            <strong>Choose your spirit</strong>
          </div>

          <div className="guardian-grid">
            {HEROES.map((option) => {
              const selected = option.id === hero.id;
              return (
                <button
                  key={option.id}
                  className={`guardian-card ${selected ? 'selected' : ''}`}
                  style={{ '--hero-color': option.color, '--hero-accent': option.secondary }}
                  onClick={() => chooseHero(option.id)}
                  aria-pressed={selected}
                >
                  <span className="guardian-glyph">{option.glyph}</span>
                  <span className="guardian-copy">
                    <small>{option.roleLabel}</small>
                    <strong>{option.name}</strong>
                  </span>
                  {selected && <em>IN USE</em>}
                </button>
              );
            })}
          </div>

          <div className="kit-panel">
            <div className="showcase-panel-title compact">
              <span>THE KIT</span>
              <strong>Abilities</strong>
            </div>
            <div className="ability-icon-row">
              {hero.skills.map((skill, index) => (
                <button
                  key={skill.id}
                  className={`ability-icon ${activeSkillIndex === index ? 'active' : ''} ${
                    skill.ultimate ? 'ultimate' : ''
                  }`}
                  style={{ '--skill-color': skill.color }}
                  onClick={() => setActiveSkillIndex(index)}
                  onPointerEnter={() => setActiveSkillIndex(index)}
                  onFocus={() => setActiveSkillIndex(index)}
                  aria-label={skill.name}
                  aria-pressed={activeSkillIndex === index}
                >
                  <span>{skill.icon}</span>
                  <b>{skill.key}</b>
                </button>
              ))}
            </div>

            <div className="ability-detail" style={{ '--skill-color': activeSkill.color }}>
              <div className="ability-detail-head">
                <span>{activeSkill.key}</span>
                <strong>{activeSkill.name}</strong>
                {activeSkill.ultimate && <em>ULTIMATE</em>}
              </div>
              <p>{activeSkill.description}</p>
              <div className="ability-detail-meta">
                <span>{activeSkill.manaCost} mana</span>
                <span>{activeSkill.cooldown}s cooldown</span>
                {activeSkill.damage ? <span>{activeSkill.damage} damage</span> : null}
                {activeSkill.heal ? <span>{activeSkill.heal} heal</span> : null}
              </div>
            </div>
          </div>

          <div className="showcase-enter-panel">
            <button className="enter-arena-button showcase-enter" onClick={start}>
              <span>ENTER THE ARENA</span>
              <em>{hero.name} · {hero.roleLabel}</em>
            </button>
            <small>No login · match progress saved locally</small>
          </div>
        </aside>
      </main>

      <footer className="showcase-footer">
        <div className="showcase-record-strip">
          <span><strong>{matchStats?.matches || 0}</strong> matches</span>
          <span><strong>{matchStats?.totalKills || 0}</strong> kills</span>
          <span><strong>{matchStats?.bestKills || 0}</strong> best game</span>
          {matchStats?.bestVictoryTime ? (
            <span><strong>{Math.floor(matchStats.bestVictoryTime / 60)}m</strong> fastest win</span>
          ) : null}
          <button className="showcase-reset" onClick={handleReset}>Reset progress</button>
        </div>
        <div className="showcase-asset-hint">
          <span>MODELS: src/assets/models</span>
          <span>SOUND: public/assets/sound</span>
        </div>
      </footer>
    </div>
  );
}
