import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARENA,
  DECORATIONS,
  ARENA_OBSTACLES,
  SIDE_PATHS,
  TEAM_STYLE,
} from '../../data/arenaConfig';
import { getArenaTheme } from '../../data/arenaThemes';
import { getModelUrl } from '../../utils/modelRegistry';
import { GLBEntity } from './ModelAsset';

const TAU = Math.PI * 2;

function Tree({ x, z, scale = 1, theme }) {
  const tree = theme.tree;
  const trunk = tree.trunk;
  if (tree.kind === 'cypress') {
    return (
      <group position={[x, 0, z]} scale={scale}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.1, 0.18, 1.6, 6]} />
          <meshStandardMaterial color={trunk} roughness={0.95} />
        </mesh>
        <mesh position={[0, 3.1, 0]}>
          <coneGeometry args={[0.7, 4.4, 7]} />
          <meshStandardMaterial color={tree.foliage} roughness={0.9} />
        </mesh>
        <mesh position={[0.25, 4.0, 0.1]}>
          <coneGeometry args={[0.42, 2.7, 7]} />
          <meshStandardMaterial color={tree.foliage2} roughness={0.9} />
        </mesh>
      </group>
    );
  }

  if (tree.kind === 'willow') {
    return (
      <group position={[x, 0, z]} scale={scale}>
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.16, 0.3, 2.3, 6]} />
          <meshStandardMaterial color={trunk} roughness={0.95} />
        </mesh>
        <mesh position={[0, 2.75, 0]} scale={[1.35, 0.75, 1.35]}>
          <sphereGeometry args={[0.9, 9, 7]} />
          <meshStandardMaterial color={tree.foliage} roughness={0.9} />
        </mesh>
        {[-0.7, 0, 0.7].map((offset, index) => (
          <mesh
            key={offset}
            position={[offset, 2.2 - index * 0.08, index === 1 ? 0.35 : -0.1]}
            rotation={[Math.PI, 0, 0]}
          >
            <coneGeometry args={[0.38, 1.5, 6]} />
            <meshStandardMaterial color={tree.foliage2} roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.18, 0.32, 2.3, 6]} />
        <meshStandardMaterial color={trunk} roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.6, 0]}>
        <coneGeometry args={[1.35, 2.2, 7]} />
        <meshStandardMaterial color={tree.foliage} roughness={0.9} />
      </mesh>
      <mesh position={[0.35, 3.4, 0.15]}>
        <coneGeometry args={[0.9, 1.8, 7]} />
        <meshStandardMaterial color={tree.foliage2} roughness={0.9} />
      </mesh>
      <mesh position={[-0.3, 4.0, -0.1]}>
        <coneGeometry args={[0.58, 1.3, 7]} />
        <meshStandardMaterial color={tree.foliage2} roughness={0.9} />
      </mesh>
    </group>
  );
}

function Rock({ x, z, scale = 1, rotation = 0, color = '#5f5b50' }) {
  return (
    <mesh position={[x, 0.38 * scale, z]} rotation={[0.15, rotation, -0.08]} scale={scale}>
      <dodecahedronGeometry args={[0.8, 0]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

function Banner({ x, z, rotation = 0, team = 'ally', scale = 1, theme }) {
  const cloth = useRef();
  const color = TEAM_STYLE[team]?.color || theme.accent;
  useFrame(({ clock }) => {
    if (!cloth.current) return;
    const t = clock.elapsedTime;
    cloth.current.rotation.y = Math.sin(t * 1.3 + x) * 0.08;
    cloth.current.rotation.z = Math.sin(t * 1.7 + z) * 0.025;
  });

  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 2.3, 0]}>
        <cylinderGeometry args={[0.055, 0.075, 4.6, 6]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.85} />
      </mesh>
      <mesh position={[0, 4.55, 0]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshStandardMaterial color={theme.accent} metalness={0.65} roughness={0.3} />
      </mesh>
      <group ref={cloth} position={[0, 3.55, 0]}>
        <mesh position={[0.48, 0, 0]}>
          <planeGeometry args={[0.95, 1.65, 4, 6]} />
          <meshStandardMaterial
            color={color}
            side={THREE.DoubleSide}
            roughness={0.8}
            transparent
            opacity={0.9}
          />
        </mesh>
        <mesh position={[0.48, 0.08, 0.012]}>
          <torusGeometry args={[0.22, 0.025, 6, 20]} />
          <meshStandardMaterial color={theme.accent} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0.48, 0.08, 0.014]}>
          <circleGeometry args={[0.09, 12]} />
          <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function Pillar({ x, z, rotation = 0, team = 'neutral', scale = 1, theme }) {
  const color = TEAM_STYLE[team]?.color || theme.accent;
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.75, 0.95, 0.44, 8]} />
        <meshStandardMaterial color={theme.groundOuter} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.34, 0.46, 2.7, 8]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.05, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.2, 8]} />
        <meshStandardMaterial color={theme.accent} metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 3.44, 0]}>
        <coneGeometry args={[0.72, 0.6, 8]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 3.88, 0]}>
        <coneGeometry args={[0.34, 0.5, 6]} />
        <meshStandardMaterial color={theme.accent} metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, 2.2, 0.4]}>
        <planeGeometry args={[0.42, 0.9]} />
        <meshStandardMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

function Lantern({ x, z, team, theme }) {
  const orb = useRef();
  const color = TEAM_STYLE[team]?.color || theme.accent;
  useFrame(({ clock }) => {
    if (!orb.current) return;
    orb.current.material.emissiveIntensity = 1.3 + Math.sin(clock.elapsedTime * 2.8 + x) * 0.35;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.045, 0.06, 2.5, 5]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.8} />
      </mesh>
      <mesh position={[0.16, 2.38, 0]}>
        <boxGeometry args={[0.26, 0.34, 0.26]} />
        <meshStandardMaterial color="#3d3027" roughness={0.8} />
      </mesh>
      <mesh ref={orb} position={[0.16, 2.36, 0]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[0.16, 2.56, 0]}>
        <coneGeometry args={[0.22, 0.18, 4]} />
        <meshStandardMaterial color={theme.accent} metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function ShanGate({ x, z, rotation = 0, team = 'ally', scale = 1, theme }) {
  const color = TEAM_STYLE[team]?.color || theme.accent;
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]} scale={scale}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 5.2, 0, 0]}>
          <mesh position={[0, 1.7, 0]}>
            <boxGeometry args={[0.8, 3.4, 0.8]} />
            <meshStandardMaterial color={theme.groundOuter} roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.5, 0]}>
            <boxGeometry args={[1.15, 0.24, 1.15]} />
            <meshStandardMaterial color={theme.accent} metalness={0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0, 4.15, 0]}>
            <coneGeometry args={[1.05, 0.7, 4]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.75, 0]}>
        <boxGeometry args={[11.1, 0.32, 0.55]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.15, 0]}>
        <coneGeometry args={[6.4, 1.1, 4]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.85, 0]}>
        <coneGeometry args={[4.6, 0.9, 4]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 5.45, 0]}>
        <coneGeometry args={[2.4, 0.7, 4]} />
        <meshStandardMaterial color={theme.accent} metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 3.44, 0.31]}>
        <planeGeometry args={[7.6, 0.55]} />
        <meshStandardMaterial color={theme.accent} side={THREE.DoubleSide} />
      </mesh>
      {[-3, 0, 3].map((offset) => (
        <mesh key={offset} position={[offset, 3.02, 0.34]}>
          <planeGeometry args={[0.8, 0.55]} />
          <meshStandardMaterial color={color} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function TimberGate({ x, z, team = 'ally', theme }) {
  const color = TEAM_STYLE[team]?.color || theme.accent;
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 4.8, 0, 0]}>
          <mesh position={[0, 1.8, 0]}>
            <cylinderGeometry args={[0.17, 0.26, 3.6, 6]} />
            <meshStandardMaterial color={theme.tree.trunk} roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.55, 0]}>
            <coneGeometry args={[0.45, 0.5, 5]} />
            <meshStandardMaterial color={theme.accent} metalness={0.25} roughness={0.6} />
          </mesh>
          <mesh position={[0, 3.05, 0.2]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.35, 0]}>
        <boxGeometry args={[10, 0.32, 0.38]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.86} />
      </mesh>
      <mesh position={[0, 3.64, 0]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[11.2, 0.13, 0.75]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.8, 0.22]}>
        <planeGeometry args={[2.1, 0.8]} />
        <meshStandardMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.82} />
      </mesh>
      <mesh position={[0, 2.8, 0.23]}>
        <torusGeometry args={[0.24, 0.025, 6, 18]} />
        <meshStandardMaterial color={theme.accent} metalness={0.4} roughness={0.45} />
      </mesh>
    </group>
  );
}

function PathSegment({ from, to, width = 2.2, color = '#645e50', y = 0.035 }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  return (
    <mesh position={[(from[0] + to[0]) / 2, y, (from[1] + to[1]) / 2]} rotation={[0, angle, 0]}>
      <boxGeometry args={[width, 0.04, length]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

function sampleLanePath(waypoints, count) {
  const points = waypoints && waypoints.length > 1 ? waypoints : [[0, 29], [0, -29]];
  const segments = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i];
    const to = points[i + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (length <= 0.0001) continue;
    segments.push({ from, to, length, start: total });
    total += length;
  }
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const distanceAlong = (i / Math.max(1, count - 1)) * total;
    const segment =
      segments.find((entry) => distanceAlong <= entry.start + entry.length) ||
      segments[segments.length - 1];
    if (!segment) continue;
    const t = Math.min(1, Math.max(0, (distanceAlong - segment.start) / segment.length));
    const x = segment.from[0] + (segment.to[0] - segment.from[0]) * t;
    const z = segment.from[1] + (segment.to[1] - segment.from[1]) * t;
    samples.push({
      x,
      z,
      angle: Math.atan2(segment.to[0] - segment.from[0], segment.to[1] - segment.from[1]),
    });
  }
  return samples;
}

function StonePath({ theme }) {
  const lane = useMemo(
    () => theme.laneWaypoints || [[0, 29], [0, -29]],
    [theme.laneWaypoints],
  );
  const stones = useMemo(() => {
    const samples = sampleLanePath(lane, 68);
    return samples.map((sample, index) => {
      const offset = (((index * 37) % 11) / 11 - 0.5) * (theme.pathWidth - 1.25);
      return {
        x: sample.x + Math.cos(sample.angle) * offset,
        z: sample.z - Math.sin(sample.angle) * offset,
        width: 0.5 + ((index * 17) % 7) / 10,
        depth: 0.45 + ((index * 29) % 8) / 12,
        rotation: sample.angle + (((index * 19) % 13) / 13 - 0.5) * 0.2,
      };
    });
  }, [lane, theme.pathWidth]);

  return (
    <group>
      {lane.slice(0, -1).map((from, index) => (
        <PathSegment
          key={`edge-${index}`}
          from={from}
          to={lane[index + 1]}
          width={theme.pathWidth + 0.26}
          color={theme.pathEdge}
          y={0.018}
        />
      ))}
      {lane.slice(0, -1).map((from, index) => (
        <PathSegment
          key={`lane-${index}`}
          from={from}
          to={lane[index + 1]}
          width={theme.pathWidth}
          color={theme.path}
          y={0.028}
        />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
        <circleGeometry args={[9, 48]} />
        <meshStandardMaterial color={theme.plaza} roughness={0.96} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.034, 0]}>
        <ringGeometry args={[7.8, 8.7, 48]} />
        <meshStandardMaterial color={theme.rim} metalness={0.3} roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
        <ringGeometry args={[5.3, 6.1, 48]} />
        <meshStandardMaterial color={theme.rim} transparent opacity={0.35} roughness={0.7} />
      </mesh>
      {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 8.25, 0.04, Math.sin(angle) * 8.25]}
          rotation={[0, -angle, 0]}
        >
          <boxGeometry args={[0.65, 0.04, 1.4]} />
          <meshStandardMaterial color={theme.rim} metalness={0.25} roughness={0.8} />
        </mesh>
      ))}
      {theme.stoneTiles &&
        stones.map((stoneData, index) => (
          <mesh
            key={index}
            position={[stoneData.x, 0.04, stoneData.z]}
            rotation={[0, stoneData.rotation, 0]}
            receiveShadow
          >
            <boxGeometry args={[stoneData.width, 0.03, stoneData.depth]} />
            <meshStandardMaterial
              color={index % 3 === 0 ? theme.stoneA : theme.stoneB}
              roughness={0.98}
            />
          </mesh>
        ))}
      {SIDE_PATHS.map((path, pathIndex) =>
        path.points.slice(0, -1).map((point, index) => (
          <PathSegment
            key={`${pathIndex}-${index}`}
            from={point}
            to={path.points[index + 1]}
            width={theme.stoneTiles ? 1.9 : 1.45}
            color={theme.path}
          />
        )),
      )}
    </group>
  );
}

function BasePlaza({ team, z, theme }) {
  const color = TEAM_STYLE[team].color;
  return (
    <group position={[0, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <circleGeometry args={[8.5, 40]} />
        <meshStandardMaterial color={theme.plaza} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
        <ringGeometry args={[7.4, 8.35, 40]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          transparent
          opacity={0.8}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[4.8, 5.05, 36]} />
        <meshStandardMaterial color={theme.rim} metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  );
}

function CliffBorder({ theme }) {
  const rocks = useMemo(() => {
    const list = [];
    for (let i = 0; i < 28; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const t = i / 28;
      list.push({
        x: side * (ARENA.halfWidth - 2.2 - (i % 4) * 0.6),
        z: -ARENA.halfLength + 4 + t * (ARENA.halfLength * 2 - 8),
        scale: 1.2 + (i % 5) * 0.27,
      });
    }
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      list.push({
        x: -ARENA.halfWidth + 4 + (i / 14) * (ARENA.halfWidth * 2 - 8),
        z: side * (ARENA.halfLength - 2.5),
        scale: 1.35 + (i % 4) * 0.3,
      });
    }
    return list;
  }, []);

  return (
    <group>
      {rocks.map((rock, index) => (
        <mesh
          key={index}
          position={[rock.x, 0.45 * rock.scale, rock.z]}
          scale={[rock.scale, rock.scale * 0.8, rock.scale]}
          rotation={[0.1, index * 0.8, -0.08]}
        >
          <dodecahedronGeometry args={[0.9, 0]} />
          <meshStandardMaterial color={theme.groundOuter} roughness={0.98} />
        </mesh>
      ))}
    </group>
  );
}

function CityWallBorder({ theme }) {
  const merlons = useMemo(() => {
    const list = [];
    for (let i = 0; i < 16; i += 1) {
      const z = -34 + i * 4.5;
      list.push([-28.2, z], [28.2, z]);
    }
    for (let i = 0; i < 10; i += 1) {
      const x = -24 + i * 5.3;
      list.push([x, -38.2], [x, 38.2]);
    }
    return list;
  }, []);

  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={`side-${side}`} position={[side * 28.2, 1.05, 0]}>
          <boxGeometry args={[1.3, 2.1, 76]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`end-${side}`} position={[0, 1.05, side * 38.2]}>
          <boxGeometry args={[56, 2.1, 1.3]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
        </mesh>
      ))}
      {merlons.map(([x, z], index) => (
        <mesh key={index} position={[x, 2.35, z]}>
          <boxGeometry args={[0.8, 0.55, 0.8]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
        </mesh>
      ))}
      {[
        [-28.2, -38.2],
        [28.2, -38.2],
        [-28.2, 38.2],
        [28.2, 38.2],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[4.2, 4.6, 4.2]} />
            <meshStandardMaterial color={theme.structureColor} roughness={0.88} />
          </mesh>
          <mesh position={[0, 5.0, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[3.4, 1.6, 4]} />
            <meshStandardMaterial color={theme.roofColor} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function RomanBorder({ theme }) {
  return (
    <group>
      {[-1, 1].map((side) =>
        Array.from({ length: 7 }, (_, index) => {
          const z = -30 + index * 10;
          const height = 1.2 + ((index * 3) % 4) * 0.55;
          return (
            <mesh key={`${side}-${index}`} position={[side * 27.4, height / 2, z]}>
              <boxGeometry args={[1.4, height, 8.5]} />
              <meshStandardMaterial color={theme.structureColor} roughness={0.92} />
            </mesh>
          );
        }),
      )}
      {[-1, 1].map((side) => (
        <mesh key={`end-${side}`} position={[0, 0.65, side * 38]}>
          <boxGeometry args={[48, 1.3, 1.2]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

function DustMotes({ color, size = 0.1 }) {
  const points = useRef();
  const positions = useMemo(() => {
    const array = new Float32Array(170 * 3);
    for (let i = 0; i < 170; i += 1) {
      array[i * 3] = (Math.random() - 0.5) * 54;
      array[i * 3 + 1] = 0.4 + Math.random() * 12;
      array[i * 3 + 2] = (Math.random() - 0.5) * 72;
    }
    return array;
  }, []);

  useFrame(({ clock }) => {
    if (!points.current) return;
    points.current.rotation.y = clock.elapsedTime * 0.012;
    points.current.position.y = Math.sin(clock.elapsedTime * 0.24) * 0.16;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={size} color={color} transparent opacity={0.35} depthWrite={false} />
    </points>
  );
}

function Moon({ color = '#f2dfb0' }) {
  return (
    <group position={[-26, 29, -45]}>
      <mesh>
        <sphereGeometry args={[5.5, 32, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh scale={1.12}>
        <sphereGeometry args={[5.5, 24, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.08} />
      </mesh>
    </group>
  );
}

function ForestRing({ theme }) {
  const trees = useMemo(() => {
    const list = [];
    const count = theme.tree.count;
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = theme.type === 'lakeForest' ? 4.2 : 15;
      const x = side * (9 + ((i * 11) % spread));
      const z = -32 + ((i * 17) % 64);
      if (Math.abs(z) > 24 && Math.abs(x) < 13) continue;
      const t = ((i * 7) % 10) / 10;
      list.push({
        x,
        z,
        scale: theme.tree.minScale + t * (theme.tree.maxScale - theme.tree.minScale),
      });
    }
    return list;
  }, [theme]);

  return (
    <group>
      {trees.map((tree, index) => (
        <Tree key={index} x={tree.x} z={tree.z} scale={tree.scale} theme={theme} />
      ))}
    </group>
  );
}

function ForestCamp({ x, z, theme }) {
  const flame = useRef();
  useFrame(({ clock }) => {
    if (!flame.current) return;
    const flicker = 1 + Math.sin(clock.elapsedTime * 12) * 0.08 + Math.sin(clock.elapsedTime * 7.3) * 0.05;
    flame.current.scale.set(flicker, 1.1 + (flicker - 1) * 2, flicker);
  });
  return (
    <group position={[x, 0, z]}>
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const angle = (index / 6) * TAU;
        return (
          <mesh key={index} position={[Math.cos(angle) * 0.55, 0.18, Math.sin(angle) * 0.55]}>
            <dodecahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color={theme.groundOuter} roughness={0.95} />
          </mesh>
        );
      })}
      {[-0.35, 0.35].map((offset) => (
        <mesh key={offset} position={[offset, 0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.12, 1, 5]} />
          <meshStandardMaterial color={theme.tree.trunk} roughness={0.9} />
        </mesh>
      ))}
      <mesh ref={flame} position={[0, 0.55, 0]}>
        <coneGeometry args={[0.24, 0.8, 6]} />
        <meshStandardMaterial color="#ff8b45" emissive="#ff6a2e" emissiveIntensity={2.2} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={1.8} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 2.2, 0.6, 0.8]} rotation={[0, 0, side * 0.12]}>
          <coneGeometry args={[0.8, 1.5, 5]} />
          <meshStandardMaterial color={side < 0 ? theme.accent : theme.structureColor} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function CityBuilding({ x, z, side, height, theme, index }) {
  const windowColor = theme.accent;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[8.2, 0.7, 9.2]} />
        <meshStandardMaterial color={theme.groundOuter} roughness={0.92} />
      </mesh>
      <mesh position={[0, height / 2 + 0.7, 0]}>
        <boxGeometry args={[7.4, height, 8.4]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, height + 0.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[5.7, 1.35, 4]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.82} />
      </mesh>
      <mesh position={[0, height + 1.65, 0]}>
        <sphereGeometry args={[0.19, 8, 8]} />
        <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={0.7} />
      </mesh>
      {[0, 1, 2].map((floor) =>
        [-1.8, 1.8].map((windowZ) => (
          <mesh
            key={`${floor}-${windowZ}`}
            position={[-side * 3.72, 1.8 + floor * 1.7, windowZ]}
            rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.78, 0.58]} />
            <meshStandardMaterial
              color={windowColor}
              emissive={windowColor}
              emissiveIntensity={index % 2 ? 0.7 : 1.1}
            />
          </mesh>
        )),
      )}
      <mesh position={[-side * 3.72, 0.9, 0]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
        <planeGeometry args={[1.2, 1.1]} />
        <meshStandardMaterial color={theme.tree.trunk} roughness={0.85} />
      </mesh>
    </group>
  );
}

function CityLamp({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[0.06, 0.1, 2.9, 6]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.0, 0]}>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={1.8} />
      </mesh>
      <mesh position={[0, 3.25, 0]}>
        <coneGeometry args={[0.28, 0.25, 4]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.7} />
      </mesh>
    </group>
  );
}

function CityFountain({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[2, 2.25, 0.5, 12]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.53, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.68, 24]} />
        <meshStandardMaterial
          color={theme.accent2}
          emissive={theme.accent2}
          emissiveIntensity={0.28}
          transparent
          opacity={0.7}
          roughness={0.2}
          metalness={0.15}
        />
      </mesh>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.28, 0.5, 1.2, 8]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.8, 0]}>
        <sphereGeometry args={[0.38, 10, 10]} />
        <meshStandardMaterial color={theme.accent} metalness={0.45} roughness={0.35} />
      </mesh>
    </group>
  );
}

function CityGate({ z, team, theme }) {
  const color = TEAM_STYLE[team].color;
  return (
    <group position={[0, 0, z]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.2, 0, 0]}>
          <mesh position={[0, 2.1, 0]}>
            <boxGeometry args={[3.1, 4.2, 3.4]} />
            <meshStandardMaterial color={theme.structureColor} roughness={0.88} />
          </mesh>
          <mesh position={[0, 4.7, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[2.5, 1.25, 4]} />
            <meshStandardMaterial color={theme.roofColor} roughness={0.78} />
          </mesh>
          <mesh position={[0, 2.2, side * 1.72]}>
            <planeGeometry args={[1.1, 2.1]} />
            <meshStandardMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.82} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 4.05, 0]}>
        <boxGeometry args={[15.3, 0.5, 0.8]} />
        <meshStandardMaterial color={theme.accent} metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, 4.48, 0]}>
        <boxGeometry args={[11, 0.35, 2.2]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.78} />
      </mesh>
    </group>
  );
}

function CityUrn({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.58, 0.72, 0.36, 10]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[0.48, 12, 10]} />
        <meshStandardMaterial color={theme.roofColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.22, 0.32, 0.3, 10]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.35, 0]} scale={[0.55, 0.8, 0.55]}>
        <sphereGeometry args={[0.5, 8, 6]} />
        <meshStandardMaterial color={theme.tree.foliage} roughness={0.9} />
      </mesh>
    </group>
  );
}

function CityScape({ theme }) {
  const buildings = useMemo(() => {
    const list = [];
    [-1, 1].forEach((side) => {
      [-26, -12, 2, 16, 28].forEach((z, index) => {
        list.push({
          x: side * 22.5,
          z,
          side,
          height: 5.4 + ((index * 3 + (side > 0 ? 1 : 0)) % 4) * 0.9,
          index: index + (side > 0 ? 5 : 0),
        });
      });
    });
    return list;
  }, []);

  return (
    <group>
      {buildings.map((building, index) => (
        <CityBuilding
          key={index}
          {...building}
          theme={theme}
        />
      ))}
      {[-22, -8, 8, 22].map((z) =>
        [-8, 8].map((x) => <CityLamp key={`${x}-${z}`} x={x} z={z} theme={theme} />),
      )}
      <CityFountain x={10} z={0} theme={theme} />
      <CityGate z={27} team="ally" theme={theme} />
      <CityGate z={-27} team="enemy" theme={theme} />
      {[-1, 1].map((side) => (
        <Tree
          key={side}
          x={side * 15}
          z={side * 10}
          scale={0.82}
          theme={theme}
        />
      ))}
    </group>
  );
}

function RomanColumn({ x, z, height = 4.8, broken = false, theme, rotation = 0 }) {
  const shaftHeight = broken ? height * 0.58 : height;
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[1.45, 0.32, 1.45]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, shaftHeight / 2 + 0.32, 0]}>
        <cylinderGeometry args={[0.38, 0.48, shaftHeight, 12]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.86} />
      </mesh>
      {!broken && (
        <mesh position={[0, shaftHeight + 0.46, 0]}>
          <boxGeometry args={[1.3, 0.28, 1.3]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.86} />
        </mesh>
      )}
      {broken && (
        <mesh position={[0.1, shaftHeight + 0.38, 0]} rotation={[0.2, 0.5, 0.25]}>
          <cylinderGeometry args={[0.28, 0.38, 0.35, 8]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function RomanArch({ x = 0, z = 0, span = 4.8, rotation = 0, team = null, theme }) {
  const color = team ? TEAM_STYLE[team].color : theme.accent;
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * span, 2.1, 0]}>
          <boxGeometry args={[1.05, 4.2, 1.15]} />
          <meshStandardMaterial color={theme.structureColor} roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, 4.1, 0]}>
        <torusGeometry args={[span, 0.46, 8, 28, Math.PI]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.88} />
      </mesh>
      <mesh position={[0, 4.55, 0]}>
        <boxGeometry args={[span * 2 + 1.4, 0.55, 1.3]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.88} />
      </mesh>
      {team && (
        <mesh position={[0, 3.0, 0.6]}>
          <planeGeometry args={[2.1, 1.1]} />
          <meshStandardMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.8} />
        </mesh>
      )}
    </group>
  );
}

function RomanAqueduct({ z, theme }) {
  return (
    <group position={[0, 0, z]}>
      {Array.from({ length: 5 }, (_, index) => {
        const x = -16 + index * 8;
        return (
          <group key={index} position={[x, 0, 0]}>
            <mesh position={[0, 3.1, 0]}>
              <boxGeometry args={[1.3, 6.2, 1.6]} />
              <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
            </mesh>
            {index < 4 && (
              <mesh position={[4, 5.0, 0]}>
                <torusGeometry args={[4, 0.65, 6, 18, Math.PI]} />
                <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
              </mesh>
            )}
          </group>
        );
      })}
      <mesh position={[0, 6.35, 0]}>
        <boxGeometry args={[35, 1.2, 2.2]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
      </mesh>
    </group>
  );
}

function RomanStatue({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[2.1, 1.1, 2.1]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.28, 0.4, 1.3, 8]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.5, 0]}>
        <sphereGeometry args={[0.35, 10, 10]} />
        <meshStandardMaterial color={theme.structureColor} roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.0, 0]}>
        <coneGeometry args={[0.45, 0.65, 6]} />
        <meshStandardMaterial color={theme.accent} metalness={0.3} roughness={0.55} />
      </mesh>
    </group>
  );
}

function RomanSite({ theme }) {
  return (
    <group>
      {[-1, 1].map((side) =>
        [-24, -12, 0, 12, 24].map((z, index) => (
          <RomanColumn
            key={`${side}-${z}`}
            x={side * 15}
            z={z}
            height={4.2 + ((index * 2) % 3) * 0.7}
            broken={index === 2 || index === 4}
            theme={theme}
            rotation={index * 0.4}
          />
        )),
      )}
      <RomanArch z={27} span={4.8} team="ally" theme={theme} />
      <RomanArch z={-27} span={4.8} team="enemy" theme={theme} />
      <RomanArch x={-19} z={4} span={2.4} rotation={Math.PI / 2} theme={theme} />
      <RomanAqueduct z={-37} theme={theme} />
      <RomanStatue x={10} z={0} theme={theme} />
      <ForestRing theme={theme} />
    </group>
  );
}

function WaterRipples({ theme }) {
  const ripples = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => ({
        x: (index % 2 === 0 ? -1 : 1) * (17.5 + (index % 4) * 1.8),
        z: -22 + ((index * 7.3) % 44),
        offset: index * 0.17,
      })),
    [],
  );
  const refs = useRef([]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    ripples.forEach((ripple, index) => {
      const mesh = refs.current[index];
      if (!mesh) return;
      const progress = (time * 0.22 + ripple.offset) % 1;
      mesh.scale.setScalar(0.35 + progress * 1.9);
      mesh.material.opacity = (1 - progress) * 0.23;
      mesh.position.set(ripple.x, 0.055, ripple.z);
    });
  });

  return (
    <group>
      {ripples.map((ripple, index) => (
        <mesh
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.82, 1, 28]} />
          <meshBasicMaterial
            color={theme.accent2}
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function WaterSurface({ theme }) {
  const water = theme.water;
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} rotation={[-Math.PI / 2, 0, 0]} position={[side * 20, 0.022, 0]}>
          <planeGeometry args={[12, 58]} />
          <meshStandardMaterial
            color={water.color}
            emissive={water.emissive}
            emissiveIntensity={0.38}
            transparent
            opacity={water.opacity}
            roughness={0.18}
            metalness={0.32}
          />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`edge-${side}`} position={[side * 13.9, 0.04, 0]}>
          <boxGeometry args={[0.25, 0.08, 58]} />
          <meshStandardMaterial color={theme.groundOuter} roughness={0.95} />
        </mesh>
      ))}
      <WaterRipples theme={theme} />
    </group>
  );
}

function ReedCluster({ x, z, theme, scale = 1 }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      {Array.from({ length: 5 }, (_, index) => {
        const offsetX = Math.sin(index * 2.1) * 0.35;
        const offsetZ = Math.cos(index * 1.7) * 0.35;
        const height = 0.8 + (index % 4) * 0.22;
        return (
          <group key={index} position={[offsetX, 0, offsetZ]}>
            <mesh position={[0, height / 2, 0]} rotation={[0, index, 0.05 * (index - 2)]}>
              <cylinderGeometry args={[0.014, 0.022, height, 4]} />
              <meshStandardMaterial color={theme.tree.foliage2} roughness={0.9} />
            </mesh>
            <mesh position={[0.02 * (index - 2), height + 0.08, 0]} rotation={[0, 0, 0.1]}>
              <coneGeometry args={[0.045, 0.24, 5]} />
              <meshStandardMaterial color={theme.accent2} roughness={0.8} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Bridge({ x = -20, z = 8, theme }) {
  const planks = useMemo(() => {
    const count = 14;
    return Array.from({ length: count }, (_, index) => {
      const t = index / (count - 1);
      return {
        x: -7 + t * 14,
        y: 0.16 + Math.sin(t * Math.PI) * 0.82,
        rotation: -Math.cos(t * Math.PI) * 0.28,
      };
    });
  }, []);

  return (
    <group position={[x, 0, z]}>
      {planks.map((plank, index) => (
        <mesh
          key={index}
          position={[plank.x, plank.y, 0]}
          rotation={[0, 0, plank.rotation]}
        >
          <boxGeometry args={[1.12, 0.13, 3.1]} />
          <meshStandardMaterial color={theme.tree.trunk} roughness={0.88} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * 1.48]}>
          {planks.filter((_, index) => index % 2 === 0).map((plank, index) => (
            <mesh key={index} position={[plank.x, plank.y + 0.66, 0]}>
              <cylinderGeometry args={[0.045, 0.055, 1.25, 5]} />
              <meshStandardMaterial color={theme.tree.trunk} roughness={0.9} />
            </mesh>
          ))}
          {planks.slice(0, -1).map((plank, index) => {
            const next = planks[index + 1];
            const dx = next.x - plank.x;
            const dy = next.y - plank.y;
            const length = Math.hypot(dx, dy);
            return (
              <mesh
                key={`rail-${index}`}
                position={[(plank.x + next.x) / 2, (plank.y + next.y) / 2 + 1.2, 0]}
                rotation={[0, 0, Math.atan2(dy, dx)]}
              >
                <boxGeometry args={[length, 0.06, 0.06]} />
                <meshStandardMaterial color={theme.accent} roughness={0.7} />
              </mesh>
            );
          })}
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={`lamp-${side}`} position={[side * 7.4, 0, 0]}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 1.8, 5]} />
            <meshStandardMaterial color={theme.tree.trunk} />
          </mesh>
          <mesh position={[0, 1.9, 0]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function LakeIsland({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.2, 20]} />
        <meshStandardMaterial color={theme.ground} roughness={1} />
      </mesh>
      <Rock x={0.5} z={0.2} scale={0.5} color={theme.groundOuter} />
      <mesh position={[-0.4, 0.8, -0.2]}>
        <cylinderGeometry args={[0.08, 0.12, 1.1, 5]} />
        <meshStandardMaterial color={theme.tree.trunk} />
      </mesh>
      <mesh position={[-0.4, 1.5, -0.2]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={1.5} />
      </mesh>
      <Tree x={0.6} z={-0.5} scale={0.55} theme={theme} />
    </group>
  );
}

function LakeScenery({ theme }) {
  return (
    <group>
      <WaterSurface theme={theme} />
      <Bridge theme={theme} />
      {[-1, 1].map((side) =>
        [-25, -15, -5, 5, 15, 25].map((z, index) => (
          <ReedCluster
            key={`${side}-${z}`}
            x={side * (13.2 + (index % 3) * 0.55)}
            z={z}
            theme={theme}
            scale={0.9 + (index % 4) * 0.12}
          />
        )),
      )}
      <LakeIsland x={22} z={-9} theme={theme} />
      <TimberGate x={0} z={27} team="ally" theme={theme} />
      <TimberGate x={0} z={-27} team="enemy" theme={theme} />
      <ForestRing theme={theme} />
    </group>
  );
}

function ShanScenery({ theme }) {
  return (
    <group>
      {DECORATIONS.map((item, index) => (
        <Decoration item={item} key={`${item.type}-${index}`} theme={theme} />
      ))}
      <ForestRing theme={theme} />
    </group>
  );
}

function ForestScenery({ theme, vast = false }) {
  return (
    <group>
      <ForestRing theme={theme} />
      <TimberGate x={0} z={27} team="ally" theme={theme} />
      <TimberGate x={0} z={-27} team="enemy" theme={theme} />
      <ForestCamp x={-14} z={vast ? -8 : -7} theme={theme} />
      {!vast && <StandingStone x={13} z={-3} theme={theme} />}
    </group>
  );
}

function StandingStone({ x, z, theme }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.2, 0]} rotation={[0.08, 0.4, -0.05]}>
        <boxGeometry args={[0.65, 2.4, 0.38]} />
        <meshStandardMaterial color={theme.groundOuter} roughness={0.98} />
      </mesh>
      <mesh position={[0, 1.25, 0.2]}>
        <torusGeometry args={[0.2, 0.025, 5, 16]} />
        <meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 1.03, 24]} />
        <meshBasicMaterial color={theme.accent2} transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function ThemeObstacles({ theme }) {
  return (
    <group>
      {ARENA_OBSTACLES.map((obstacle, index) => {
        if (theme.type === 'city') {
          return <CityUrn key={index} x={obstacle.x} z={obstacle.z} theme={theme} />;
        }
        if (theme.type === 'roman') {
          return (
            <RomanColumn
              key={index}
              x={obstacle.x}
              z={obstacle.z}
              height={2.2}
              broken
              theme={theme}
              rotation={index * 0.5}
            />
          );
        }
        if (obstacle.type === 'tree' && !(theme.type === 'lakeForest' && Math.abs(obstacle.x) > 13.5)) {
          return <Tree key={index} x={obstacle.x} z={obstacle.z} scale={1.15} theme={theme} />;
        }
        return (
          <Rock
            key={index}
            x={obstacle.x}
            z={obstacle.z}
            scale={obstacle.r > 1.5 ? 1.5 : 1.1}
            rotation={index}
            color={theme.groundOuter}
          />
        );
      })}
    </group>
  );
}

function Decoration({ item, theme }) {
  switch (item.type) {
    case 'gate':
      return (
        <ShanGate
          x={item.x}
          z={item.z}
          rotation={item.rotation}
          team={item.team}
          scale={item.scale || 1}
          theme={theme}
        />
      );
    case 'pillar':
      return (
        <Pillar
          x={item.x}
          z={item.z}
          rotation={item.rotation}
          team={item.team}
          theme={theme}
        />
      );
    case 'banner':
      return (
        <Banner
          x={item.x}
          z={item.z}
          rotation={item.rotation}
          team={item.team}
          theme={theme}
        />
      );
    case 'tree':
      return (
        <Tree
          x={item.x}
          z={item.z}
          scale={1 + ((Math.abs(item.x) + Math.abs(item.z)) % 3) * 0.12}
          theme={theme}
        />
      );
    case 'rock':
      return (
        <Rock
          x={item.x}
          z={item.z}
          rotation={item.rotation}
          scale={1.2}
          color={theme.groundOuter}
        />
      );
    case 'lantern':
      return <Lantern x={item.x} z={item.z} team={item.team} theme={theme} />;
    default:
      return null;
  }
}

function BorderScenery({ theme }) {
  if (theme.border === 'city') return <CityWallBorder theme={theme} />;
  if (theme.border === 'roman') return <RomanBorder theme={theme} />;
  return <CliffBorder theme={theme} />;
}

function ThemeScenery({ theme }) {
  switch (theme.type) {
    case 'city':
      return <CityScape theme={theme} />;
    case 'roman':
      return <RomanSite theme={theme} />;
    case 'lakeForest':
      return <LakeScenery theme={theme} />;
    case 'forest':
      return <ForestScenery theme={theme} />;
    case 'vastForest':
      return <ForestScenery theme={theme} vast />;
    case 'shan':
    default:
      return <ShanScenery theme={theme} />;
  }
}

function ThemeModels({ theme }) {
  const placements = theme.modelPlacements || [];
  return (
    <group>
      {placements.map((placement, index) => {
        const url = getModelUrl(placement.model);
        if (!url) return null;
        return (
          <group
            key={`${placement.model}-${index}`}
            position={[placement.x || 0, 0, placement.z || 0]}
            rotation={[0, placement.rotation || 0, 0]}
          >
            <GLBEntity
              url={url}
              fallback={null}
              height={placement.height || 2}
              animation="Idle"
            />
          </group>
        );
      })}
    </group>
  );
}

export function GroundTargetRing({ engine }) {
  const group = useRef();
  const outer = useRef();
  const inner = useRef();

  useFrame(({ clock }) => {
    if (!engine || !group.current) return;
    const indicator = engine.moveIndicator;
    const age = engine.time - indicator.created;
    if (!indicator.active || age > 0.9) {
      group.current.visible = false;
      return;
    }
    group.current.visible = true;
    group.current.position.x = indicator.x;
    group.current.position.z = indicator.z;
    const pulse = 1 + Math.sin(clock.elapsedTime * 9) * 0.06 + age * 0.55;
    group.current.scale.setScalar(pulse);
    if (outer.current) outer.current.opacity = Math.max(0, 0.85 - age);
    if (inner.current) inner.current.opacity = Math.max(0, 0.5 - age * 0.5);
  });

  return (
    <group ref={group} position={[0, 0.065, 0]} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.88, 32]} />
        <meshBasicMaterial ref={outer} color="#8bffe4" transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.27, 20]} />
        <meshBasicMaterial ref={inner} color="#f8e2a4" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[0, Math.PI / 4, 0]}>
        <planeGeometry args={[0.34, 0.05]} />
        <meshBasicMaterial color="#8bffe4" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}

function PlayerRangeRings({ engine }) {
  const attackRing = useRef();
  const skillRing = useRef();
  const skillMaterial = useRef();

  useFrame(() => {
    if (!engine) return;
    const player = engine.player;
    if (attackRing.current) {
      attackRing.current.visible = player.alive;
      attackRing.current.position.x = player.x;
      attackRing.current.position.z = player.z;
      attackRing.current.scale.setScalar(player.attackRange);
    }
    const index = engine.previewSkillIndex;
    const skill = index >= 0 ? player.skills[index] : null;
    if (skillRing.current && skillMaterial.current) {
      skillRing.current.visible = Boolean(skill && player.alive);
      if (skill) {
        const radius =
          skill.type === 'aoe_self'
            ? skill.radius
            : skill.type === 'buff' || skill.type === 'heal'
              ? skill.radius || 3
              : skill.range || skill.radius || player.attackRange;
        skillRing.current.position.x = player.x;
        skillRing.current.position.z = player.z;
        skillRing.current.scale.setScalar(radius);
        skillMaterial.current.color.set(skill.color);
        skillMaterial.current.opacity = 0.55;
      }
    }
  });

  return (
    <group>
      <mesh ref={attackRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.052, 0]}>
        <ringGeometry args={[0.965, 1, 56]} />
        <meshBasicMaterial color="#a9fff0" transparent opacity={0.14} depthWrite={false} />
      </mesh>
      <mesh ref={skillRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.058, 0]} visible={false}>
        <ringGeometry args={[0.972, 1, 64]} />
        <meshBasicMaterial ref={skillMaterial} color="#ffd166" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

export default function ArenaEnvironment3D({ engine, onGroundClick, arenaId = 'shan' }) {
  const theme = getArenaTheme(arenaId);
  const handleClick = (event) => {
    event.stopPropagation();
    if (!onGroundClick) return;
    onGroundClick(event.point.x, event.point.z);
  };

  return (
    <>
      <color attach="background" args={[theme.fog]} />
      <fog attach="fog" args={[theme.fog, theme.fogNear, theme.fogFar]} />
      <ambientLight intensity={theme.ambientIntensity} color={theme.ambientColor} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, theme.hemiIntensity]} />
      <directionalLight
        position={theme.sunPosition}
        intensity={theme.sunIntensity}
        color={theme.sunColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-camera-near={1}
        shadow-camera-far={100}
        shadow-bias={-0.0007}
      />
      <pointLight
        position={[0, 8, 30]}
        color={TEAM_STYLE.ally.color}
        intensity={theme.baseLightIntensity}
        distance={24}
        decay={2}
      />
      <pointLight
        position={[0, 8, -30]}
        color={TEAM_STYLE.enemy.color}
        intensity={theme.baseLightIntensity}
        distance={24}
        decay={2}
      />
      {theme.type === 'city' && (
        <pointLight position={[0, 9, 0]} color={theme.accent} intensity={5} distance={30} decay={2} />
      )}
      {theme.type === 'roman' && (
        <pointLight position={[0, 11, 0]} color={theme.sunColor} intensity={4} distance={32} decay={2} />
      )}

      {theme.moon && <Moon color={theme.accent} />}

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={handleClick}
      >
        <planeGeometry args={[ARENA.width, ARENA.length, 1, 1]} />
        <meshStandardMaterial color={theme.ground} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[52, 64]} />
        <meshStandardMaterial color={theme.groundOuter} roughness={1} />
      </mesh>

      <StonePath theme={theme} />
      <BasePlaza team="ally" z={32} theme={theme} />
      <BasePlaza team="enemy" z={-32} theme={theme} />
      <BorderScenery theme={theme} />
      <ThemeScenery theme={theme} />
      <ThemeModels theme={theme} />
      <ThemeObstacles theme={theme} />

      <DustMotes color={theme.accent2} size={theme.type === 'vastForest' ? 0.13 : 0.1} />
      <PlayerRangeRings engine={engine} />
      <GroundTargetRing engine={engine} />
    </>
  );
}
