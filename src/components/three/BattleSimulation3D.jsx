import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { BattleEngine } from '../../game/battleEngine';
import { CAMERA_RULES, TEAM_STYLE } from '../../data/arenaConfig';
import { getArenaTheme } from '../../data/arenaThemes';
import { soundEffects } from '../../utils/soundEffects';
import ArenaEnvironment3D from './ArenaEnvironment3D';
import { HeroModel, MinionModel, ShrineModel } from './ModelAsset';

// -----------------------------------------------------------------------------
// Simulation loop and camera
// -----------------------------------------------------------------------------

function SimulationLoop({ engine, keysRef }) {
  useFrame((_, delta) => {
    const keys = keysRef.current;
    let x = 0;
    let z = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
    engine.setPlayerInput(x, z);
    engine.update(delta);
  });
  return null;
}

function CameraRig({ engine }) {
  const { camera } = useThree();
  const lookTarget = useRef(new THREE.Vector3(0, 0, 28));
  const initialized = useRef(false);

  useFrame((_, delta) => {
    const player = engine.player;
    const zoom = engine.cameraZoom;
    const base = engine.cameraMode === 'close' ? CAMERA_RULES.closeOffset : CAMERA_RULES.tacticalOffset;
    const desiredX = player.x;
    const desiredY = base[1] * zoom;
    const desiredZ = player.z + base[2] * zoom;
    const damping = 1 - Math.exp(-CAMERA_RULES.followDamping * Math.min(delta, 0.05));

    if (!initialized.current) {
      camera.position.set(desiredX, desiredY, desiredZ);
      lookTarget.current.set(player.x, 0, player.z - CAMERA_RULES.lookAhead);
      initialized.current = true;
    } else {
      camera.position.x += (desiredX - camera.position.x) * damping;
      camera.position.y += (desiredY - camera.position.y) * damping;
      camera.position.z += (desiredZ - camera.position.z) * damping;
      lookTarget.current.x += (player.x - lookTarget.current.x) * damping;
      lookTarget.current.z += (player.z - CAMERA_RULES.lookAhead - lookTarget.current.z) * damping;
    }

    if (engine.cameraShake > 0.01) {
      const amount = engine.cameraShake * 0.32;
      camera.position.x += (Math.random() - 0.5) * amount;
      camera.position.y += (Math.random() - 0.5) * amount;
      camera.position.z += (Math.random() - 0.5) * amount;
    }
    camera.lookAt(lookTarget.current);
  });
  return null;
}

// -----------------------------------------------------------------------------
// Entities
// -----------------------------------------------------------------------------

function HealthBar({ entity, fillRef, manaRef, shieldRef, barGroupRef }) {
  const team = TEAM_STYLE[entity.team] || TEAM_STYLE.ally;
  const isStructure = entity.entityType === 'structure';
  const isHero = entity.entityType === 'hero';
  const width = isStructure ? 2.5 : isHero ? 1.65 : 0.85;
  const height = isStructure ? 0.23 : isHero ? 0.16 : 0.09;
  const y = isStructure
    ? entity.type === 'core'
      ? 7.0
      : 4.4
    : isHero
      ? 3.02
      : 1.38;

  return (
    <Billboard position={[0, y, 0]} ref={barGroupRef}>
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[width + 0.08, height + 0.08]} />
        <meshBasicMaterial color="#101817" transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#3a1d21" transparent opacity={0.92} depthWrite={false} />
      </mesh>
      <mesh ref={fillRef} position={[0, 0, 0.002]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={team.color} depthWrite={false} />
      </mesh>
      {isHero && (
        <>
          <mesh position={[0, -height - 0.075, 0]}>
            <planeGeometry args={[width, height * 0.55]} />
            <meshBasicMaterial color="#15263a" transparent opacity={0.9} depthWrite={false} />
          </mesh>
          <mesh ref={manaRef} position={[0, -height - 0.075, 0.002]}>
            <planeGeometry args={[width, height * 0.55]} />
            <meshBasicMaterial color="#62b8f4" depthWrite={false} />
          </mesh>
          <mesh ref={shieldRef} position={[0, height + 0.07, 0.002]} visible={false}>
            <planeGeometry args={[width, height * 0.45]} />
            <meshBasicMaterial color="#ffe6a8" transparent opacity={0.85} depthWrite={false} />
          </mesh>
        </>
      )}
    </Billboard>
  );
}

function EntityView({ entity, engine, onSelect }) {
  const group = useRef();
  const fill = useRef();
  const mana = useRef();
  const shieldBar = useRef();
  const targetRing = useRef();
  const shieldBubble = useRef();
  const barGroup = useRef();
  const isHero = entity.entityType === 'hero';
  const isStructure = entity.entityType === 'structure';
  const selectable = entity.team !== engine.player.team;

  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.position.x = entity.x;
    group.current.position.z = entity.z;
    group.current.rotation.y = entity.facing || 0;
    group.current.visible = entity.alive;

    if (barGroup.current) {
      barGroup.current.visible =
        entity.alive && (entity.entityType !== 'minion' || entity.hp < entity.maxHp);
    }

    if (fill.current && entity.maxHp > 0) {
      const ratio = Math.max(0, entity.hp / entity.maxHp);
      const width = isStructure ? 2.5 : isHero ? 1.65 : 0.85;
      fill.current.scale.x = ratio;
      fill.current.position.x = -width * (1 - ratio) * 0.5;
    }
    if (mana.current && isHero) {
      const ratio = Math.max(0, entity.mana / entity.maxMana);
      const width = 1.65;
      mana.current.scale.x = ratio;
      mana.current.position.x = -width * (1 - ratio) * 0.5;
    }
    if (shieldBar.current && isHero) {
      const hasShield = entity.shield > 1;
      shieldBar.current.visible = hasShield;
      if (hasShield) {
        const ratio = Math.min(1, entity.shield / 100);
        shieldBar.current.scale.x = ratio;
        shieldBar.current.position.x = -1.65 * (1 - ratio) * 0.5;
      }
    }
    if (targetRing.current) {
      targetRing.current.visible = engine.player.targetId === entity.id && entity.alive;
      targetRing.current.rotation.z = clock.elapsedTime * 0.8;
    }
    if (shieldBubble.current && isHero) {
      const active = entity.shield > 1;
      shieldBubble.current.visible = active;
      if (active) {
        const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.04;
        shieldBubble.current.scale.setScalar(pulse);
      }
    }
  });

  const handleClick = (event) => {
    event.stopPropagation();
    if (selectable) onSelect(entity.id);
  };

  const handlePointerOver = (event) => {
    if (!selectable) return;
    event.stopPropagation();
    document.body.style.cursor = 'pointer';
  };
  const handlePointerOut = () => {
    document.body.style.cursor = 'default';
  };

  return (
    <group
      ref={group}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {isHero && <HeroModel hero={entity.heroData} team={entity.team} />}
      {entity.entityType === 'minion' && <MinionModel team={entity.team} kind={entity.kind} />}
      {isStructure && <ShrineModel team={entity.team} type={entity.type} />}

      {!isStructure && (
        <mesh ref={shieldBubble} position={[0, 1.25, 0]} visible={false}>
          <sphereGeometry args={[0.92, 16, 12]} />
          <meshBasicMaterial color="#ffe6a8" transparent opacity={0.12} depthWrite={false} />
        </mesh>
      )}

      <mesh ref={targetRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]} visible={false}>
        <ringGeometry args={[0.7, 0.84, 28]} />
        <meshBasicMaterial color="#ffd166" transparent opacity={0.85} depthWrite={false} />
      </mesh>

      <HealthBar
        entity={entity}
        fillRef={fill}
        manaRef={mana}
        shieldRef={shieldBar}
        barGroupRef={barGroup}
      />
    </group>
  );
}

function DynamicEntities({ engine, onSelect }) {
  const [, setVersion] = useState(0);
  const lastVersion = useRef(engine.renderVersion);

  useEffect(() => {
    const interval = setInterval(() => {
      if (engine.renderVersion !== lastVersion.current) {
        lastVersion.current = engine.renderVersion;
        setVersion((value) => value + 1);
      }
    }, 160);
    return () => clearInterval(interval);
  }, [engine]);

  const entities = engine.getRenderableEntities();
  return entities.map((entity) => (
    <EntityView key={entity.id} entity={entity} engine={engine} onSelect={onSelect} />
  ));
}

// -----------------------------------------------------------------------------
// Projectiles and effects pools
// -----------------------------------------------------------------------------

const PROJECTILE_POOL = 54;
const EFFECT_POOL = 48;
const BEAM_POOL = 14;

function CombatFxLayer({ engine }) {
  const projectileRefs = useRef([]);
  const effectRefs = useRef([]);
  const beamRefs = useRef([]);
  const projectileSlots = useMemo(() => Array.from({ length: PROJECTILE_POOL }), []);
  const effectSlots = useMemo(() => Array.from({ length: EFFECT_POOL }), []);
  const beamSlots = useMemo(() => Array.from({ length: BEAM_POOL }), []);
  const beamKinds = useMemo(
    () => new Set(['spawn', 'shrineBreak', 'level', 'ward', 'blessing', 'storm', 'mist']),
    [],
  );

  useFrame(({ clock }) => {
    for (let i = 0; i < projectileSlots.length; i += 1) {
      const mesh = projectileRefs.current[i];
      if (!mesh) continue;
      const projectile = engine.projectiles[i];
      if (!projectile) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const y = projectile.kind === 'shrineBolt' ? 2.1 : 1.15;
      mesh.position.set(projectile.x, y + Math.sin(clock.elapsedTime * 12 + i) * 0.05, projectile.z);
      mesh.scale.setScalar(Math.max(0.6, projectile.radius * 3.3));
      if (mesh.material) {
        mesh.material.color.set(projectile.color);
        mesh.material.emissive.set(projectile.color);
      }
    }

    let beamIndex = 0;
    for (let i = 0; i < effectSlots.length; i += 1) {
      const mesh = effectRefs.current[i];
      if (!mesh) continue;
      const effect = engine.effects[i];
      if (!effect) {
        mesh.visible = false;
        continue;
      }
      const progress = 1 - effect.life / effect.maxLife;
      mesh.visible = true;
      mesh.position.set(effect.x, 0.07, effect.z);
      mesh.rotation.z = effect.angle || 0;
      mesh.scale.setScalar(Math.max(0.05, effect.radius * (0.25 + progress * 0.82)));
      if (mesh.material) {
        mesh.material.color.set(effect.color);
        mesh.material.opacity = Math.max(0, (1 - progress) * 0.78);
      }
      if (beamKinds.has(effect.kind) && beamIndex < beamSlots.length) {
        const beam = beamRefs.current[beamIndex];
        if (beam) {
          beam.visible = true;
          beam.position.set(effect.x, 1.3, effect.z);
          const beamScale = Math.max(0.1, effect.radius * 0.17 * (1 - progress * 0.5));
          beam.scale.set(beamScale, 1 + progress * 2.2, beamScale);
          if (beam.material) {
            beam.material.color.set(effect.color);
            beam.material.opacity = Math.max(0, (1 - progress) * 0.25);
          }
        }
        beamIndex += 1;
      }
    }
    for (let i = beamIndex; i < beamSlots.length; i += 1) {
      if (beamRefs.current[i]) beamRefs.current[i].visible = false;
    }
  });

  return (
    <group>
      {projectileSlots.map((_, index) => (
        <mesh
          key={`projectile-${index}`}
          ref={(node) => {
            projectileRefs.current[index] = node;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial
            color="#ffe6a8"
            emissive="#ffe6a8"
            emissiveIntensity={1.8}
            transparent
            opacity={0.95}
          />
        </mesh>
      ))}
      {effectSlots.map((_, index) => (
        <mesh
          key={`effect-${index}`}
          ref={(node) => {
            effectRefs.current[index] = node;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.82, 1, 48]} />
          <meshBasicMaterial
            color="#ffd166"
            transparent
            opacity={0.6}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {beamSlots.map((_, index) => (
        <mesh
          key={`beam-${index}`}
          ref={(node) => {
            beamRefs.current[index] = node;
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.22, 0.34, 2.6, 10, 1, true]} />
          <meshBasicMaterial
            color="#ffd166"
            transparent
            opacity={0.2}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

// -----------------------------------------------------------------------------
// Canvas wrapper
// -----------------------------------------------------------------------------

function SceneContent({ engine, keysRef, onSelect, arenaId }) {
  const handleGroundClick = useCallback(
    (x, z) => {
      soundEffects.init();
      engine.issueMove(x, z);
    },
    [engine],
  );

  return (
    <>
      <SimulationLoop engine={engine} keysRef={keysRef} />
      <CameraRig engine={engine} />
      <ArenaEnvironment3D engine={engine} arenaId={arenaId} onGroundClick={handleGroundClick} />
      <DynamicEntities engine={engine} onSelect={onSelect} />
      <CombatFxLayer engine={engine} />
    </>
  );
}

export default function BattleSimulation3D({
  hero,
  matchId,
  arenaId = 'shan',
  simRef,
  onMatchEnd,
  settings,
  onSettingsChange,
}) {
  const containerRef = useRef();
  const keysRef = useRef(new Set());
  const onMatchEndRef = useRef(onMatchEnd);
  onMatchEndRef.current = onMatchEnd;
  const settingsRef = useRef(settings || {});
  const [engine] = useState(
    () =>
      new BattleEngine({
        playerHeroId: hero.id,
        onMatchEnd: (result) => onMatchEndRef.current?.(result),
        settings: settingsRef.current,
        laneWaypoints: getArenaTheme(arenaId).laneWaypoints,
      }),
  );

  useEffect(() => {
    if (simRef) simRef.current = engine;
    return () => {
      if (simRef && simRef.current === engine) simRef.current = null;
    };
  }, [engine, simRef]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const code = event.code;
      const movement = [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ];
      if (movement.includes(code)) event.preventDefault();
      keysRef.current.add(code);
      if (event.repeat) return;
      if (engine.paused && code !== 'Escape' && code !== 'KeyP') return;
      if (code === 'Space' || code === 'KeyJ') {
        engine.attackCommand();
        return;
      }
      if (code === 'Digit1' || code === 'KeyQ') {
        engine.castSkill(0);
        return;
      }
      if (code === 'Digit2' || code === 'KeyF') {
        engine.castSkill(1);
        return;
      }
      if (code === 'Digit3' || code === 'KeyE') {
        engine.castSkill(2);
        return;
      }
      if (code === 'Digit4' || code === 'KeyR') {
        engine.castSkill(3);
        return;
      }
      if (code === 'KeyC') {
        engine.cycleCamera();
        onSettingsChange?.({ cameraMode: engine.cameraMode });
        return;
      }
      if (code === 'Escape' || code === 'KeyP') {
        engine.togglePause();
      }
    };
    const onKeyUp = (event) => keysRef.current.delete(event.code);
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engine, onSettingsChange]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return () => {};
    let saveTimer = null;
    const onWheel = (event) => {
      event.preventDefault();
      engine.setCameraZoom(engine.cameraZoom - event.deltaY * 0.0008);
      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        onSettingsChange?.({ cameraZoom: engine.cameraZoom });
      }, 350);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', onWheel);
      if (saveTimer) window.clearTimeout(saveTimer);
    };
  }, [engine, onSettingsChange]);

  const handleSelect = useCallback(
    (id) => {
      soundEffects.init();
      engine.selectEntity(id);
    },
    [engine],
  );

  return (
    <div className="battle-canvas" ref={containerRef} data-match-id={matchId}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 28, 52], fov: 42, near: 0.1, far: 170 }}
        onCreated={({ camera }) => {
          engine.camera = camera;
        }}
      >
        <Suspense fallback={null}>
          <SceneContent
            engine={engine}
            keysRef={keysRef}
            onSelect={handleSelect}
            arenaId={arenaId}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
