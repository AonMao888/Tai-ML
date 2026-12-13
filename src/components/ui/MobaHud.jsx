import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getHeroById } from '../../data/heroesData';
import { getArenaTheme } from '../../data/arenaThemes';
import { worldToMinimap } from '../../data/arenaConfig';
import { soundEffects } from '../../utils/soundEffects';

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function FloatingCombatText({ simRef }) {
  const slots = useMemo(
    () =>
      Array.from({ length: 24 }, () => ({
        popupId: null,
      })),
    [],
  );
  const slotIds = useRef(slots.map(() => null));
  const elementRefs = useRef([]);
  const vector = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = requestAnimationFrame(update);
      const engine = simRef.current;
      const camera = engine?.camera;
      if (!engine || !camera) return;
      const active = new Map(engine.popups.map((popup) => [popup.id, popup]));

      for (let i = 0; i < slotIds.current.length; i += 1) {
        if (slotIds.current[i] && !active.has(slotIds.current[i])) {
          slotIds.current[i] = null;
        }
      }

      active.forEach((popup, id) => {
        if (slotIds.current.includes(id)) return;
        const free = slotIds.current.findIndex((value) => value === null);
        if (free >= 0) slotIds.current[free] = id;
      });

      for (let i = 0; i < slotIds.current.length; i += 1) {
        const element = elementRefs.current[i];
        if (!element) continue;
        const popup = active.get(slotIds.current[i]);
        if (!popup) {
          element.style.display = 'none';
          continue;
        }
        vector.set(popup.x, popup.y, popup.z).project(camera);
        if (vector.z > 1 || vector.z < -1) {
          element.style.display = 'none';
          continue;
        }
        const x = (vector.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-vector.y * 0.5 + 0.5) * window.innerHeight;
        const progress = 1 - popup.life / popup.maxLife;
        element.style.display = 'block';
        element.className = `floating-number ${popup.kind}`;
        element.textContent = popup.text;
        element.style.opacity = String(Math.max(0, 1 - progress * 0.85));
        element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${
          1.05 - progress * 0.18
        })`;
      }
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [simRef, vector]);

  return (
    <div className="floating-combat-layer" aria-hidden="true">
      {slots.map((_, index) => (
        <div
          key={index}
          ref={(node) => {
            elementRefs.current[index] = node;
          }}
          className="floating-number"
          style={{ display: 'none' }}
        />
      ))}
    </div>
  );
}

function Minimap({ snapshot, arena }) {
  const map = snapshot?.minimap;
  if (!map) return null;
  const lanePoints = (arena?.laneWaypoints || [])
    .map(([x, z]) => {
      const point = worldToMinimap(x, z);
      return `${point.left},${point.top}`;
    })
    .join(' ');
  return (
    <div className="minimap-shell" aria-label="Arena minimap">
      <div className="minimap-topline">
        <span>LANE MAP</span>
        <span>WAVE {snapshot.waveNumber}</span>
      </div>
      <div className="minimap">
        <div className="minimap-enemy-glow" />
        <div className="minimap-ally-glow" />
        <svg
          className="minimap-path"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={lanePoints}
            fill="none"
            stroke="rgba(227, 196, 119, 0.14)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={lanePoints}
            fill="none"
            stroke="rgba(227, 196, 119, 0.42)"
            strokeWidth="1.1"
            strokeDasharray="2 2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="minimap-plaza" />
        {map.structures.map((structure) => {
          const pos = worldToMinimap(structure.x, structure.z);
          return (
            <span
              key={structure.id}
              className={`minimap-structure ${structure.team} ${structure.type} ${
                structure.alive ? '' : 'destroyed'
              }`}
              style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
              title={structure.id}
            />
          );
        })}
        {map.minions.map((minion) => {
          const pos = worldToMinimap(minion.x, minion.z);
          return (
            <span
              key={minion.id}
              className={`minimap-minion ${minion.team} ${minion.kind}`}
              style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
            />
          );
        })}
        {map.heroes.map((hero) => {
          const pos = worldToMinimap(hero.x, hero.z);
          return (
            <span
              key={hero.id}
              className={`minimap-hero ${hero.team} ${hero.isPlayer ? 'player' : ''}`}
              style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
              title={hero.heroId}
            >
              {hero.isPlayer ? '◆' : ''}
            </span>
          );
        })}
        <span className="minimap-compass">N</span>
      </div>
    </div>
  );
}

function CoreStatus({ label, core, team }) {
  const ratio = core ? Math.max(0, core.hp / core.maxHp) : 0;
  return (
    <div className={`core-status ${team}`}>
      <div className="core-status-label">
        <span>{label}</span>
        <strong>{core?.alive === false ? 'FALLEN' : core ? `${Math.ceil(core.hp)} / ${core.maxHp}` : 'FALLEN'}</strong>
      </div>
      <div className="core-status-track">
        <i style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

function SkillButton({ skill, index, engine, snapshotPlayer }) {
  const remaining = skill.cooldownRemaining || 0;
  const ratio = skill.cooldown > 0 ? Math.min(1, remaining / skill.cooldown) : 0;
  const noMana = snapshotPlayer.mana < skill.manaCost;
  const unavailable = !snapshotPlayer.alive || !skill.ready;

  const cast = () => {
    soundEffects.init();
    engine.castSkill(index);
  };

  return (
    <button
      className={`skill-button ${skill.ultimate ? 'ultimate' : ''} ${
        noMana ? 'no-mana' : ''
      } ${unavailable ? 'unavailable' : ''}`}
      onClick={cast}
      onPointerEnter={() => engine.setPreviewSkill(index)}
      onPointerLeave={() => engine.clearPreviewSkill()}
      title={`${skill.name} · ${skill.manaCost} mana · ${skill.cooldown}s`}
      aria-label={`${skill.name}, ${skill.key}`}
    >
      <span className="skill-key">{skill.key}</span>
      <span className="skill-icon">{skill.icon}</span>
      <span className="skill-name">{skill.name}</span>
      <span className="skill-mana">{skill.manaCost}</span>
      <span className="skill-cooldown" style={{ height: `${ratio * 100}%` }}>
        {remaining > 0.1 ? <b>{Math.ceil(remaining)}</b> : null}
      </span>
      <span className="skill-hotkey">{index + 1}</span>
    </button>
  );
}

export default function MobaHud({
  simRef,
  arenaId = 'shan',
  settings,
  onSettingsChange,
  onRestart,
}) {
  const [snapshot, setSnapshot] = useState(null);
  const [surrenderArmed, setSurrenderArmed] = useState(false);

  useEffect(() => {
    const read = () => {
      const engine = simRef.current;
      if (!engine) return;
      setSnapshot(engine.getSnapshot());
    };
    read();
    const interval = setInterval(read, 120);
    return () => clearInterval(interval);
  }, [simRef]);

  useEffect(() => {
    if (!snapshot?.paused) setSurrenderArmed(false);
  }, [snapshot?.paused]);

  useEffect(() => {
    if (!surrenderArmed) return () => {};
    const timer = window.setTimeout(() => setSurrenderArmed(false), 3000);
    return () => window.clearTimeout(timer);
  }, [surrenderArmed]);

  const engine = simRef.current;
  if (!snapshot || !engine) return null;
  const hero = getHeroById(snapshot.player.heroId);
  const arena = getArenaTheme(arenaId);
  const player = snapshot.player;
  const hpRatio = Math.max(0, player.hp / player.maxHp);
  const manaRatio = Math.max(0, player.mana / player.maxMana);
  const xpRatio = Math.min(1, player.xp / Math.max(1, player.xpTarget));
  const attackReady = player.attackCooldown <= 0;

  const toggleMute = () => {
    soundEffects.init();
    const next = !(settings?.muted || false);
    soundEffects.setMuted(next);
    onSettingsChange?.({ muted: next });
  };

  const toggleCamera = () => {
    engine.cycleCamera();
    onSettingsChange?.({ cameraMode: engine.cameraMode });
  };

  const togglePause = () => {
    engine.togglePause();
    setSnapshot((current) => (current ? { ...current, paused: engine.paused } : current));
  };

  const surrender = () => {
    if (!surrenderArmed) {
      setSurrenderArmed(true);
      return;
    }
    engine.surrender();
    setSurrenderArmed(false);
  };

  return (
    <div className={`moba-hud ${hpRatio < 0.3 && player.alive ? 'danger-pulse' : ''}`}>
      {hpRatio < 0.3 && player.alive && <div className="low-health-vignette" />}

      <FloatingCombatText simRef={simRef} />

      <header className="match-topbar">
        <div className="brand-lockup">
          <span className="brand-mark">✧</span>
          <div>
            <strong>SHAN ARENA</strong>
            <em>HERITAGE CLASH</em>
          </div>
        </div>
        <span className="arena-room-tag">
          <b>{arena.glyph}</b>
          {arena.name}
        </span>

        <div className="match-clock">
          <span>{formatTime(snapshot.time)}</span>
          <small>WAVE {snapshot.waveNumber} · NEXT {Math.ceil(snapshot.nextWaveIn)}s</small>
        </div>

        <div className="match-scoreline">
          <span className="score-ally">{snapshot.score.ally}</span>
          <em>SOULS</em>
          <span className="score-enemy">{snapshot.score.enemy}</span>
          <span className="kda-readout">
            {player.kills} / {player.deaths} / {player.assists}
          </span>
        </div>

        <div className="topbar-actions">
          <button className="hud-icon-button" onClick={toggleCamera} title="Toggle camera (C)">
            ◉<small>{snapshot.camera.mode === 'close' ? 'CLOSE' : 'TACT'}</small>
          </button>
          <button className="hud-icon-button" onClick={toggleMute} title="Toggle sound">
            {settings?.muted ? '◌' : '◉'}<small>{settings?.muted ? 'MUTE' : 'SND'}</small>
          </button>
          <button className="hud-icon-button" onClick={togglePause} title="Pause (Esc)">
            {snapshot.paused ? '▶' : 'Ⅱ'}<small>{snapshot.paused ? 'PLAY' : 'PAUSE'}</small>
          </button>
          <button className={`hud-icon-button surrender ${surrenderArmed ? 'armed' : ''}`} onClick={surrender} title="Surrender">
            ⚑<small>{surrenderArmed ? 'CONFIRM' : 'SURR'}</small>
          </button>
        </div>
      </header>

      <section className="objective-strip">
        <CoreStatus label="DAWN SHRINE" core={snapshot.cores.ally} team="ally" />
        <div className="objective-center">
          <span className="objective-knot">✦</span>
          <small>DESTROY THE EMBER SHRINE</small>
        </div>
        <CoreStatus label="EMBER SHRINE" core={snapshot.cores.enemy} team="enemy" />
      </section>

      <Minimap snapshot={snapshot} arena={arena} />

      {snapshot.announcement && (
        <div key={snapshot.announcement.id} className={`arena-announcement ${snapshot.announcement.tone}`}>
          <span>{snapshot.announcement.tone === 'danger' ? '⚑' : snapshot.announcement.tone === 'ultimate' ? '✺' : '✧'}</span>
          {snapshot.announcement.text}
        </div>
      )}

      {!player.alive && (
        <div className="respawn-overlay">
          <div className="respawn-ring">
            <span>{player.respawnIn}</span>
          </div>
          <strong>RETURNING TO THE DAWN SHRINE</strong>
          <p>Your spirit gathers at the ancestor stone.</p>
        </div>
      )}

      <section className="bottom-hud">
        <div className="player-vitals">
          <div className="portrait-orb" style={{ '--hero-color': hero.color }}>
            <span>{hero.glyph}</span>
            <b>{player.level}</b>
          </div>
          <div className="vitals-body">
            <div className="vitals-name">
              <strong>{player.name}</strong>
              <span>{hero.title}</span>
            </div>
            <div className="vital-bar health">
              <i style={{ width: `${hpRatio * 100}%` }} />
              {player.shield > 1 && (
                <span className="shield-overlay" style={{ width: `${Math.min(100, (player.shield / player.maxHp) * 100)}%` }} />
              )}
              <b>{Math.ceil(player.hp)} / {player.maxHp}</b>
            </div>
            <div className="vital-bar mana">
              <i style={{ width: `${manaRatio * 100}%` }} />
              <b>{Math.ceil(player.mana)} / {player.maxMana}</b>
            </div>
            <div className="xp-row">
              <span className="level-chip">LV {player.level}</span>
              <div className="xp-track"><i style={{ width: `${xpRatio * 100}%` }} /></div>
              <span className="gold-chip">✦ {player.gold}</span>
            </div>
          </div>
        </div>

        <div className="skill-dock">
          <button
            className={`basic-attack-button ${attackReady ? '' : 'cooling'}`}
            onClick={() => engine.attackCommand()}
            title="Basic attack (J / Space)"
          >
            <span>⚔</span>
            <small>J</small>
            {!attackReady && (
              <i
                style={{
                  height: `${
                    Math.min(1, player.attackCooldown / Math.max(0.01, player.attackCooldownMax)) * 100
                  }%`,
                }}
              />
            )}
          </button>
          {snapshot.skills.map((skill, index) => (
            <SkillButton
              key={skill.id}
              skill={skill}
              index={index}
              engine={engine}
              snapshotPlayer={player}
            />
          ))}
        </div>

        <div className="match-tips">
          <span className="tip-line"><kbd>CLICK</kbd> move / target</span>
          <span className="tip-line"><kbd>J</kbd> attack · <kbd>1-4</kbd> skills</span>
          <span className="tip-line"><kbd>C</kbd> camera · <kbd>ESC</kbd> pause</span>
          <span className="wave-pill">SHIELD {Math.round(player.shield)}</span>
        </div>
      </section>

      {snapshot.paused && !snapshot.ended && (
        <div className="pause-overlay">
          <div className="pause-card">
            <span className="pause-knot">✦</span>
            <small>THE LANTERN HANGS STILL</small>
            <h2>Arena Paused</h2>
            <p>The shrines wait. Your match timer is frozen.</p>
            <div className="pause-actions">
              <button className="primary" onClick={togglePause}>Resume Battle</button>
              <button onClick={() => onRestart?.()}>Restart Match</button>
              <button className="danger" onClick={() => engine.surrender()}>Surrender</button>
            </div>
            <div className="pause-settings">
              <button onClick={toggleMute}>{settings?.muted ? 'Sound: Off' : 'Sound: On'}</button>
              <button onClick={toggleCamera}>Camera: {snapshot.camera.mode === 'close' ? 'Close' : 'Tactical'}</button>
            </div>
            <div className="pause-controls">
              <span><kbd>WASD</kbd> move</span>
              <span><kbd>J</kbd> attack</span>
              <span><kbd>1-4</kbd> skills</span>
              <span><kbd>Q</kbd><kbd>F</kbd><kbd>E</kbd><kbd>R</kbd> alt skills</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
