'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

export default function Pickup({ id, pos, type, taken, playerRef, onTake }) {
  const ref = useRef()
  const magnet = useRef(new THREE.Vector3())
  const tmp = useRef(new THREE.Vector3())
  useFrame((state, delta) => {
    if (!ref.current || taken) return
    ref.current.rotation.y += delta * 1.1
    const bobY = pos[1] + 0.35 + Math.sin(state.clock.elapsedTime * 2.5) * 0.1
    const p = playerRef?.current?.position
    if (p) {
      tmp.current.set(p.x - pos[0], (p.y + 0.8) - bobY, p.z - pos[2])
      const d2 = tmp.current.lengthSq()
      if (d2 < 9 && d2 > 0.01) {
        // satisfying magnet pull when close
        tmp.current.normalize().multiplyScalar(Math.min(1, (3 - Math.sqrt(d2)) * 0.7))
        magnet.current.lerp(tmp.current, Math.min(1, delta * 6))
      } else {
        magnet.current.lerp(tmp.current.set(0, 0, 0), Math.min(1, delta * 5))
      }
      const dx = p.x - pos[0], dy = (p.y + 0.7) - bobY, dz = p.z - pos[2]
      if (dx * dx + dy * dy + dz * dz < 2.0 && onTake) onTake(id, type)
    }
    ref.current.position.set(pos[0] + magnet.current.x, bobY + magnet.current.y * 0.4, pos[2] + magnet.current.z)
  })
  if (taken) return null
  const isAmmo = type === 'ammo'
  return (
    <group ref={ref} position={pos}>
      {isAmmo ? (
        <group>
          <RoundedBox args={[0.58, 0.36, 0.42]} radius={0.04} smoothness={2} castShadow>
            <meshStandardMaterial color="#5c6349" metalness={0.35} roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0.21, 0]} castShadow>
            <boxGeometry args={[0.62, 0.08, 0.46]} />
            <meshStandardMaterial color="#434834" metalness={0.4} roughness={0.55} />
          </mesh>
          {[-0.16, 0, 0.16].map((x) => (
            <mesh key={x} position={[x, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.05, 0.16, 8]} />
              <meshStandardMaterial color="#c98a3a" emissive="#ff9a3c" emissiveIntensity={1.1} metalness={0.7} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.22]}>
            <boxGeometry args={[0.4, 0.07, 0.02]} />
            <meshStandardMaterial color="#2c2f22" emissive="#ffb35c" emissiveIntensity={0.7} />
          </mesh>
        </group>
      ) : (
        <group>
          <RoundedBox args={[0.56, 0.42, 0.44]} radius={0.05} smoothness={2} castShadow>
            <meshStandardMaterial color="#d6d2c8" metalness={0.15} roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0, 0.23]}>
            <boxGeometry args={[0.11, 0.34, 0.02]} />
            <meshStandardMaterial color="#a62b24" emissive="#a62b24" emissiveIntensity={0.35} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.23]}>
            <boxGeometry args={[0.34, 0.11, 0.02]} />
            <meshStandardMaterial color="#a62b24" emissive="#a62b24" emissiveIntensity={0.35} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <torusGeometry args={[0.14, 0.03, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#7a7d78" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
      )}
      <pointLight color={isAmmo ? '#ff9a3c' : '#e8b4a0'} intensity={1.6} distance={3.5} decay={2} />
    </group>
  )
}
