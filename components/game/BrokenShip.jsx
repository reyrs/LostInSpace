'use client'
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { metalTex, scorchTex, threeTexture } from '@/lib/textures'
import { terrainHeight, WORLD } from '@/lib/terrain'

export function ShipModel({ repaired = false }) {
  const metalMap = useMemo(() => threeTexture(metalTex(21)), [])
  const hull = repaired ? '#a9aba2' : '#84867e'
  return (
    <group>
      {/* Fuselage */}
      <mesh position={[0, 1.35, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.58, 1.02, 4.3, 18]} />
        <meshStandardMaterial map={metalMap || undefined} color={hull} metalness={0.72} roughness={0.42} />
      </mesh>
      <mesh position={[0, 1.35, 2.45]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.58, 1.1, 18]} />
        <meshStandardMaterial map={metalMap || undefined} color="#74766e" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* Cockpit canopy */}
      <mesh position={[0, 2.02, 0.75]} scale={[0.72, 0.52, 1.15]} castShadow>
        <sphereGeometry args={[0.72, 24, 18]} />
        <meshPhysicalMaterial color="#8a5a28" metalness={0.15} roughness={0.08} clearcoat={1} clearcoatRoughness={0.12} />
      </mesh>
      {/* Spine + stripe */}
      <mesh position={[0, 2.18, -0.9]} castShadow>
        <boxGeometry args={[0.34, 0.3, 2.2]} />
        <meshStandardMaterial map={metalMap || undefined} color="#6a6c64" metalness={0.75} roughness={0.4} />
      </mesh>
      <mesh position={[0.86, 1.5, 0.4]} rotation={[0, 0, 0.06]}>
        <boxGeometry args={[0.04, 0.22, 2.6]} />
        <meshStandardMaterial color="#9a5a34" metalness={0.4} roughness={0.55} />
      </mesh>
      <mesh position={[-0.86, 1.5, 0.4]} rotation={[0, 0, -0.06]}>
        <boxGeometry args={[0.04, 0.22, 2.6]} />
        <meshStandardMaterial color="#9a5a34" metalness={0.4} roughness={0.55} />
      </mesh>
      {/* Wings */}
      {[1, -1].map((s) => (
        <group key={s} position={[s * 1.85, 1.05, -0.95]} rotation={[0, -s * 0.38, s * 0.1]}>
          <RoundedBox args={[2.7, 0.14, 1.15]} radius={0.05} smoothness={2} castShadow receiveShadow>
            <meshStandardMaterial map={metalMap || undefined} color="#7b7d74" metalness={0.7} roughness={0.45} />
          </RoundedBox>
          <mesh position={[s * 1.5, 0.1, 0]} castShadow>
            <boxGeometry args={[0.5, 0.3, 0.9]} />
            <meshStandardMaterial color="#5c5e56" metalness={0.7} roughness={0.5} />
          </mesh>
          <mesh position={[s * 1.45, s > 0 ? 0.02 : 0.02, 0.62]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#2a0d0d" emissive={s > 0 ? '#37c978' : '#c23b2e'} emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
      {/* Tail fin */}
      <mesh position={[0, 2.25, -1.95]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 1.15, 0.9]} />
        <meshStandardMaterial map={metalMap || undefined} color="#76786e" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* Engines */}
      {[-0.52, 0.52].map((x) => (
        <group key={x} position={[x, 1.25, -2.2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.44, 0.7, 14]} />
            <meshStandardMaterial map={metalMap || undefined} color="#55574f" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, -0.36]} rotation={[0, 0, 0]}>
            <circleGeometry args={[0.3, 16]} />
            <meshStandardMaterial color="#17120e" emissive={repaired ? '#6a3d16' : '#3d1c08'} emissiveIntensity={repaired ? 1.4 : 0.5} side={2} />
          </mesh>
        </group>
      ))}
      {/* Landing legs */}
      {[
        { pos: [0.75, 0.45, 1.1], rot: [0.3, 0, -0.42] },
        { pos: [-0.75, 0.45, 1.1], rot: [0.3, 0, 0.42] },
        { pos: [0, 0.4, -1.5], rot: [-0.5, 0, 0.1] },
      ].map((l, i) => (
        <group key={i} position={l.pos} rotation={l.rot}>
          <mesh castShadow>
            <cylinderGeometry args={[0.07, 0.09, 1.1, 8]} />
            <meshStandardMaterial color="#4c4e48" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.58, 0]}>
            <boxGeometry args={[0.42, 0.09, 0.42]} />
            <meshStandardMaterial color="#3c3e38" metalness={0.7} roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* Antenna */}
      <mesh position={[0.3, 2.6, -1.5]} castShadow>
        <cylinderGeometry args={[0.02, 0.03, 1.1, 6]} />
        <meshStandardMaterial color="#8a8c84" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0.3, 3.18, -1.5]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#2a0d0d" emissive="#c23b2e" emissiveIntensity={2} />
      </mesh>
      {!repaired && (
        <>
          {/* Broken wing tip + detached panel on the ground are sold by the
              scorch/debris dressing in BrokenShip below. */}
          <mesh position={[-1.15, 0.85, -1.7]} rotation={[0.5, 0.4, 0.9]} castShadow>
            <boxGeometry args={[0.9, 0.1, 0.7]} />
            <meshStandardMaterial map={metalMap || undefined} color="#6d6f66" metalness={0.7} roughness={0.55} />
          </mesh>
        </>
      )}
    </group>
  )
}

export default function BrokenShip() {
  const scorchMap = useMemo(() => threeTexture(scorchTex()), [])
  return (
    <group position={[WORLD.ship.x, terrainHeight(WORLD.ship.x, WORLD.ship.z), WORLD.ship.z]} rotation={[0, 0.7, 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3.4, 28]} />
        <meshBasicMaterial map={scorchMap || undefined} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <ShipModel repaired={false} />
      <pointLight position={[0, 2.1, 0.9]} color="#d8a05c" intensity={3} distance={7} decay={2} />
    </group>
  )
}
