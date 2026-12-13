import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  getHeroModelUrl,
  getMinionModelUrl,
  getShrineModelUrl,
} from '../../utils/modelRegistry';

/**
 * ModelAsset bridges optional custom .glb art and procedural fallbacks.
 *
 * GLB files placed in src/assets/models are discovered by modelRegistry.js.
 * When a file is absent (the normal out-of-the-box case) the expressive
 * procedural mesh below is rendered instead, so the game is always immediately
 * playable.
 */

const SKIN = '#d8a578';

class ModelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    // A broken custom asset must never take down the arena.
    if (process.env.NODE_ENV !== 'production') console.warn('Custom model failed:', error);
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function GlbModel({
  url,
  height = 2.5,
  animation = 'Idle',
  rotation = [0, 0, 0],
  scale = 1,
  tintColor = null,
}) {
  const { scene, animations } = useGLTF(url);
  const rootRef = useRef();
  const clone = useMemo(() => {
    const next = scene.clone(true);
    const tintMaterial = (material) => {
      if (!material) {
        return new THREE.MeshStandardMaterial({
          color: tintColor || '#d9c9a4',
          roughness: 0.62,
          metalness: 0.16,
        });
      }
      const canTint =
        tintColor &&
        !material.map &&
        !material.vertexColors &&
        (!material.name || /default/i.test(material.name)) &&
        (!material.color || material.color.getHex() === 0xffffff);
      if (!canTint) return material;
      const tinted = material.clone();
      tinted.color = new THREE.Color(tintColor);
      tinted.roughness = 0.6;
      tinted.metalness = 0.16;
      return tinted;
    };

    next.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = false;
      if (child.geometry && !child.geometry.attributes.normal) {
        child.geometry.computeVertexNormals();
      }
      child.material = Array.isArray(child.material)
        ? child.material.map(tintMaterial)
        : tintMaterial(child.material);
    });
    return next;
  }, [scene, tintColor]);
  const { actions } = useAnimations(animations, rootRef);

  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const targetScale = height / Math.max(0.001, size.y);
    return {
      scale: targetScale,
      offset: [-center.x, -box.min.y, -center.z],
    };
  }, [clone, height]);

  useEffect(() => {
    if (!actions) return () => {};
    const entries = Object.entries(actions);
    if (!entries.length) return () => {};
    const wanted = String(animation || 'Idle').toLowerCase();
    const found =
      entries.find(([name]) => name.toLowerCase().includes(wanted)) ||
      entries.find(([name]) => name.toLowerCase().includes('idle')) ||
      entries[0];
    const action = found?.[1];
    if (!action) return () => {};
    action.reset().fadeIn(0.18).play();
    return () => {
      action.fadeOut(0.18);
    };
  }, [actions, animation]);

  return (
    <group ref={rootRef} rotation={rotation} scale={scale}>
      <group scale={fit.scale}>
        <primitive object={clone} position={fit.offset} />
      </group>
    </group>
  );
}

export function GLBEntity({
  url,
  fallback,
  height = 2.5,
  animation = 'Idle',
  rotation = [0, 0, 0],
  scale = 1,
  tintColor = null,
}) {
  useEffect(() => {
    if (!url) return;
    try {
      useGLTF.preload(url);
    } catch {
      // The ErrorBoundary below still protects the render tree.
    }
  }, [url]);

  if (!url) return fallback;
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbModel
          url={url}
          height={height}
          animation={animation}
          rotation={rotation}
          scale={scale}
          tintColor={tintColor}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}

// -----------------------------------------------------------------------------
// Procedural hero
// -----------------------------------------------------------------------------

function Weapon({ type, color, secondary }) {
  const ref = useRef();

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    if (type === 'mage' || type === 'support') {
      ref.current.rotation.z = Math.sin(t * 1.5) * 0.08;
    }
  });

  if (type === 'fighter') {
    return (
      <group ref={ref} position={[0, -0.36, 0.13]} rotation={[0.15, 0, -0.12]}>
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[0.075, 1.05, 0.035]} />
          <meshStandardMaterial color="#dbe4e5" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[0.42, 0.07, 0.08]} />
          <meshStandardMaterial color={secondary} metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.24, 0]}>
          <cylinderGeometry args={[0.035, 0.045, 0.3, 6]} />
          <meshStandardMaterial color="#6b3b25" roughness={0.8} />
        </mesh>
      </group>
    );
  }
  if (type === 'mage') {
    return (
      <group ref={ref} position={[0, -0.34, 0.1]} rotation={[0.05, 0, -0.18]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.028, 0.04, 1.2, 6]} />
          <meshStandardMaterial color="#6f4a2c" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <torusGeometry args={[0.19, 0.05, 8, 20]} />
          <meshStandardMaterial color={secondary} metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color={color} emissive={secondary} emissiveIntensity={0.8} />
        </mesh>
      </group>
    );
  }
  if (type === 'ranger') {
    return (
      <group ref={ref} position={[0.08, -0.16, 0.2]} rotation={[0.05, 0.15, 0]}>
        <mesh>
          <boxGeometry args={[0.48, 0.08, 0.09]} />
          <meshStandardMaterial color="#5b3c2b" roughness={0.75} />
        </mesh>
        <mesh position={[0.1, 0.16, 0]} rotation={[0, 0, -0.55]}>
          <boxGeometry args={[0.06, 0.42, 0.04]} />
          <meshStandardMaterial color={secondary} metalness={0.45} roughness={0.45} />
        </mesh>
        <mesh position={[0.1, -0.16, 0]} rotation={[0, 0, 0.55]}>
          <boxGeometry args={[0.06, 0.42, 0.04]} />
          <meshStandardMaterial color={secondary} metalness={0.45} roughness={0.45} />
        </mesh>
        <mesh position={[-0.03, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.55, 4]} />
          <meshStandardMaterial color="#efeee5" />
        </mesh>
      </group>
    );
  }
  return (
    <group ref={ref} position={[0, -0.4, 0.12]} rotation={[0.08, 0, -0.1]}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 1.25, 6]} />
        <meshStandardMaterial color="#5a3f2c" roughness={0.8} />
      </mesh>
      <mesh position={[0.22, 1.05, 0]}>
        <boxGeometry args={[0.02, 0.55, 0.02]} />
        <meshStandardMaterial color="#6a4c2c" />
      </mesh>
      <mesh position={[0.28, 0.84, 0]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color={secondary} emissive={color} emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.28, 0.84, 0]}>
        <torusGeometry args={[0.18, 0.018, 6, 16]} />
        <meshStandardMaterial color="#f4d58b" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

export function ProceduralHero({ hero, team = 'ally' }) {
  const bodyRef = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const gongRef = useRef();
  const teamColor = team === 'ally' ? '#68e2cb' : '#ff7b86';
  const clothColor = hero.color;
  const trimColor = hero.secondary;
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);
  const isMage = hero.role === 'mage';

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.sin(t * 2.2) * 0.035;
      bodyRef.current.rotation.z = Math.sin(t * 1.2) * 0.022;
    }
    if (leftArm.current) leftArm.current.rotation.x = Math.sin(t * 1.8) * 0.13;
    if (rightArm.current) rightArm.current.rotation.x = -Math.sin(t * 1.8) * 0.1 - 0.08;
    if (gongRef.current) gongRef.current.rotation.z = Math.sin(t * 0.9) * 0.16;
  });

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <ringGeometry args={[0.54, 0.72, 28]} />
        <meshBasicMaterial color={teamColor} transparent opacity={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.52, 28]} />
        <meshBasicMaterial color={teamColor} transparent opacity={0.12} side={THREE.DoubleSide} />
      </mesh>

      <group ref={bodyRef}>
        {/* Legs */}
        <mesh position={[-0.18, 0.36, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 0.65, 8]} />
          <meshStandardMaterial color="#3d2b26" roughness={0.8} />
        </mesh>
        <mesh position={[0.18, 0.36, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 0.65, 8]} />
          <meshStandardMaterial color="#3d2b26" roughness={0.8} />
        </mesh>
        {[-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x, 0.07, 0.08]}>
            <boxGeometry args={[0.18, 0.1, 0.3]} />
            <meshStandardMaterial color="#4c3021" roughness={0.9} />
          </mesh>
        ))}

        {/* Layered robe */}
        <mesh position={[0, 0.82, 0]}>
          <coneGeometry args={[0.52, 1.05, 8, 1, true]} />
          <meshStandardMaterial color={clothColor} roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.84, 0]}>
          <coneGeometry args={[0.42, 0.9, 8, 1, true]} />
          <meshStandardMaterial color={hero.accent} roughness={0.75} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 1.08, 0]}>
          <torusGeometry args={[0.3, 0.055, 8, 20]} />
          <meshStandardMaterial color={trimColor} metalness={0.45} roughness={0.4} />
        </mesh>

        {/* Torso and shoulders */}
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.26, 0.34, 0.55, 8]} />
          <meshStandardMaterial color={clothColor} roughness={0.68} />
        </mesh>
        <mesh position={[-0.32, 1.5, 0]}>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color={trimColor} metalness={0.35} roughness={0.5} />
        </mesh>
        <mesh position={[0.32, 1.5, 0]}>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color={trimColor} metalness={0.35} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.43, -0.2]}>
          <coneGeometry args={[0.26, 0.6, 5]} />
          <meshStandardMaterial color={teamColor} roughness={0.7} />
        </mesh>

        {/* Arms */}
        <group ref={leftArm} position={[-0.38, 1.46, 0]} rotation={[0, 0, -0.12]}>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.07, 0.085, 0.52, 8]} />
            <meshStandardMaterial color={clothColor} roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.54, 0]}>
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshStandardMaterial color={SKIN} roughness={0.7} />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.38, 1.46, 0]} rotation={[0, 0, 0.12]}>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.07, 0.085, 0.52, 8]} />
            <meshStandardMaterial color={clothColor} roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.54, 0]}>
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshStandardMaterial color={SKIN} roughness={0.7} />
          </mesh>
          <Weapon type={hero.role} color={clothColor} secondary={trimColor} />
        </group>

        {/* Head */}
        <mesh position={[0, 1.88, 0]}>
          <sphereGeometry args={[0.21, 14, 14]} />
          <meshStandardMaterial color={SKIN} roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.99, -0.02]} rotation={[-0.2, 0, 0]}>
          <coneGeometry args={[0.27, 0.38, 8]} />
          <meshStandardMaterial color={hero.accent} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.93, 0.18]}>
          <torusGeometry args={[0.15, 0.025, 6, 16]} />
          <meshStandardMaterial color={trimColor} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[-0.075, 1.9, 0.185]}>
          <sphereGeometry args={[0.018, 6, 6]} />
          <meshBasicMaterial color="#1d1514" />
        </mesh>
        <mesh position={[0.075, 1.9, 0.185]}>
          <sphereGeometry args={[0.018, 6, 6]} />
          <meshBasicMaterial color="#1d1514" />
        </mesh>

        {/* Role flourishes */}
        {isMage && (
          <group ref={gongRef} position={[0, 1.75, -0.55]} rotation={[0.1, 0, 0]}>
            <mesh>
              <torusGeometry args={[0.43, 0.045, 8, 36]} />
              <meshStandardMaterial color={trimColor} metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh>
              <circleGeometry args={[0.4, 32]} />
              <meshStandardMaterial
                color={clothColor}
                metalness={0.6}
                roughness={0.3}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <circleGeometry args={[0.1, 16]} />
              <meshStandardMaterial color={trimColor} emissive={trimColor} emissiveIntensity={0.6} />
            </mesh>
          </group>
        )}
        {hero.role === 'support' && (
          <group position={[0, 1.3, -0.42]}>
            <mesh>
              <sphereGeometry args={[0.13, 10, 10]} />
              <meshStandardMaterial color="#ffe6a8" emissive="#ffcf78" emissiveIntensity={1.8} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.19, 0.015, 5, 16]} />
              <meshStandardMaterial color="#f7dc9c" metalness={0.7} />
            </mesh>
          </group>
        )}
        {hero.role === 'ranger' && (
          <group position={[0, 1.24, -0.33]} rotation={[0, 0, 0.3]}>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.7, 6]} />
              <meshStandardMaterial color="#5a3926" roughness={0.8} />
            </mesh>
            {[0.15, 0.05, -0.05].map((y) => (
              <mesh key={y} position={[0, y, 0.1]}>
                <cylinderGeometry args={[0.012, 0.012, 0.8, 4]} />
                <meshStandardMaterial color="#d4c49f" />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}

export function HeroModel({ hero, team = 'ally' }) {
  const fallback = <ProceduralHero hero={hero} team={team} />;
  const url = getHeroModelUrl(hero);
  return (
    <GLBEntity
      url={url}
      fallback={fallback}
      height={2.55}
      animation="Idle"
      tintColor={hero.color}
    />
  );
}

// -----------------------------------------------------------------------------
// Procedural minion
// -----------------------------------------------------------------------------

export function ProceduralMinion({ team = 'ally', kind = 'melee' }) {
  const group = useRef();
  const flag = useRef();
  const teamColor = team === 'ally' ? '#5ce0c6' : '#ff717d';
  const cloth = team === 'ally' ? '#2d6862' : '#7a2b33';
  const isSiege = kind === 'siege';
  const isRanged = kind === 'ranged';
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);
  const scale = isSiege ? 1.25 : 1;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    if (group.current) {
      group.current.position.y = Math.abs(Math.sin(t * 3.2)) * 0.035;
      group.current.rotation.z = Math.sin(t * 2.1) * 0.018;
    }
    if (flag.current) flag.current.rotation.y = Math.sin(t * 2) * 0.18;
  });

  return (
    <group ref={group} scale={scale}>
      <mesh position={[0, 0.32, 0]}>
        <coneGeometry args={[0.3, 0.64, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <torusGeometry args={[0.24, 0.04, 6, 14]} />
        <meshStandardMaterial color={teamColor} metalness={0.3} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.67, 0]}>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshStandardMaterial color={SKIN} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <coneGeometry args={[0.23, 0.26, 7]} />
        <meshStandardMaterial color="#c9a15b" metalness={0.3} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.58, 0.17]}>
        <boxGeometry args={[0.04, 0.1, 0.03]} />
        <meshStandardMaterial color={teamColor} emissive={teamColor} emissiveIntensity={0.6} />
      </mesh>
      <group position={[0.24, 0.48, 0.04]} rotation={[0.2, 0, -0.18]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.018, 0.025, 0.85, 5]} />
          <meshStandardMaterial color="#5a3c27" roughness={0.85} />
        </mesh>
        {isRanged ? (
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.16, 0.015, 5, 12, Math.PI]} />
            <meshStandardMaterial color="#e4d2a3" />
          </mesh>
        ) : (
          <mesh position={[0, 0.68, 0]}>
            <coneGeometry args={[0.06, 0.24, 4]} />
            <meshStandardMaterial color="#d9dfdc" metalness={0.6} roughness={0.3} />
          </mesh>
        )}
      </group>
      {isSiege && (
        <mesh position={[0, 0.52, 0.28]}>
          <torusGeometry args={[0.25, 0.06, 6, 18]} />
          <meshStandardMaterial color="#d6aa52" metalness={0.55} roughness={0.4} />
        </mesh>
      )}
      <group ref={flag} position={[-0.28, 0.62, -0.08]}>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.9, 4]} />
          <meshStandardMaterial color="#6a482d" />
        </mesh>
        <mesh position={[0, 0.58, 0.12]}>
          <planeGeometry args={[0.28, 0.22]} />
          <meshStandardMaterial color={teamColor} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export function MinionModel({ team, kind }) {
  const fallback = <ProceduralMinion team={team} kind={kind} />;
  return (
    <GLBEntity
      url={getMinionModelUrl()}
      fallback={fallback}
      height={1.3}
      animation="Walk"
      tintColor={team === 'ally' ? '#66e4cd' : '#ef7581'}
    />
  );
}

// -----------------------------------------------------------------------------
// Procedural shrine / keeper
// -----------------------------------------------------------------------------

export function ProceduralShrine({ team = 'ally', type = 'core' }) {
  const crystal = useRef();
  const ring = useRef();
  const teamColor = team === 'ally' ? '#5ee5cd' : '#ff7782';
  const roofColor = team === 'ally' ? '#1f5d58' : '#6d222b';
  const gold = '#e8c66b';
  const isCore = type === 'core';
  const scale = isCore ? 1 : 0.72;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (crystal.current) {
      crystal.current.rotation.y = t * 0.65;
      crystal.current.position.y = (isCore ? 4.5 : 3.2) + Math.sin(t * 1.4) * 0.12;
    }
    if (ring.current) ring.current.rotation.z = -t * 0.35;
  });

  return (
    <group scale={scale}>
      {/* Stepped stone plinth */}
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[2.8, 3.2, 0.45, 8]} />
        <meshStandardMaterial color="#6b6558" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[2.25, 2.6, 0.35, 8]} />
        <meshStandardMaterial color="#847a67" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[1.8, 2.1, 0.28, 8]} />
        <meshStandardMaterial color="#9a8b70" roughness={0.85} />
      </mesh>

      {/* Shrine body */}
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[1.25, 1.6, 1.25, 8]} />
        <meshStandardMaterial color="#453b33" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.12, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.22, 8]} />
        <meshStandardMaterial color={gold} metalness={0.45} roughness={0.4} />
      </mesh>

      {/* Ring of pillars */}
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
        const x = Math.cos(angle) * 2.1;
        const z = Math.sin(angle) * 2.1;
        return (
          <group key={index} position={[x, 0, z]}>
            <mesh position={[0, 1.15, 0]}>
              <cylinderGeometry args={[0.14, 0.18, 2.1, 7]} />
              <meshStandardMaterial color="#7b6c58" roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.25, 0]}>
              <boxGeometry args={[0.42, 0.18, 0.42]} />
              <meshStandardMaterial color={gold} metalness={0.4} roughness={0.5} />
            </mesh>
          </group>
        );
      })}

      {/* Tiered Shan roof */}
      <mesh position={[0, 2.65, 0]}>
        <coneGeometry args={[2.05, 0.65, 8]} />
        <meshStandardMaterial color={roofColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.12, 0]}>
        <coneGeometry args={[1.5, 0.58, 8]} />
        <meshStandardMaterial color={roofColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.52, 0]}>
        <coneGeometry args={[0.95, 0.48, 8]} />
        <meshStandardMaterial color={roofColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.85, 0]}>
        <coneGeometry args={[0.26, 0.46, 6]} />
        <meshStandardMaterial color={gold} metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Floating crystal */}
      <mesh ref={crystal} position={[0, isCore ? 4.5 : 3.2, 0]}>
        <octahedronGeometry args={[isCore ? 0.42 : 0.3, 0]} />
        <meshStandardMaterial
          color={teamColor}
          emissive={teamColor}
          emissiveIntensity={2.1}
          metalness={0.1}
          roughness={0.15}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh ref={ring} position={[0, isCore ? 4.5 : 3.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[isCore ? 0.86 : 0.62, 0.04, 6, 32]} />
        <meshStandardMaterial color={teamColor} emissive={teamColor} emissiveIntensity={1.3} transparent opacity={0.8} />
      </mesh>

      {/* Banners */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.4, 0, 0.4]}>
          <mesh position={[0, 1.8, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 3.2, 5]} />
            <meshStandardMaterial color="#5c4029" />
          </mesh>
          <mesh position={[0, 2.7, 0.34]}>
            <planeGeometry args={[0.62, 1.45]} />
            <meshStandardMaterial color={teamColor} side={THREE.DoubleSide} transparent opacity={0.9} />
          </mesh>
        </group>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.84, 0]}>
        <ringGeometry args={[2.05, 2.25, 32]} />
        <meshBasicMaterial color={teamColor} transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function ShrineModel({ team, type = 'core' }) {
  const fallback = <ProceduralShrine team={team} type={type} />;
  return (
    <GLBEntity
      url={getShrineModelUrl()}
      fallback={fallback}
      height={type === 'core' ? 5.8 : 4.2}
      animation="Idle"
      tintColor={team === 'ally' ? '#5ee5cd' : '#ff7782'}
    />
  );
}

/**
 * Optional helper for apps that know their model pack is installed and want to
 * warm the GLTF cache before the first match.
 */
export function preloadInstalledModel(url) {
  if (!url) return;
  try {
    useGLTF.preload(url);
  } catch {
    // Missing files are expected; procedural fallbacks cover them.
  }
}
