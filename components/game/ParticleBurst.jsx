'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// One-shot effect: bright sparks (+ smoke puff and flash light for
// explosions, rising motes for pickups). Spawned by the page bursts state.
export default function ParticleBurst({ position, color = '#ffb35c', kind = 'burst' }) {
  const groupRef = useRef()
  const lightRef = useRef()
  const elapsed = useRef(0)
  const isExplosion = kind === 'explosion'
  const isPickup = kind === 'pickup'

  const sparks = useMemo(() => {
    const n = isExplosion ? 26 : isPickup ? 16 : 18
    return Array.from({ length: n }, () => {
      const dir = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * (isPickup ? 1.4 : 1.8) + (isPickup ? 0.4 : 0.2), (Math.random() - 0.5) * 2)
      const speed = (isExplosion ? 6 : isPickup ? 2.2 : 4.2) + Math.random() * (isExplosion ? 7 : 3)
      return {
        pos: new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3),
        vel: dir.normalize().multiplyScalar(speed),
        size: 0.05 + Math.random() * (isExplosion ? 0.1 : 0.07),
      }
    })
  }, [isExplosion, isPickup])

  const smokes = useMemo(() => {
    if (!isExplosion) return []
    return Array.from({ length: 7 }, () => ({
      pos: new THREE.Vector3((Math.random() - 0.5) * 0.8, Math.random() * 0.5, (Math.random() - 0.5) * 0.8),
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6),
      size: 0.4 + Math.random() * 0.5,
    }))
  }, [isExplosion])

  const sparkColor = useMemo(() => new THREE.Color(color).multiplyScalar(2.2), [color])
  const dur = isExplosion ? 1.1 : 0.85

  useFrame((_, delta) => {
    if (!groupRef.current) return
    elapsed.current += delta
    const dt = Math.min(delta, 0.05)
    const t = elapsed.current / dur
    const grav = isPickup ? 2.5 : isExplosion ? 7 : 8.5
    const sparkMeshes = groupRef.current.children.filter((c) => c.name === 'spark')
    sparkMeshes.forEach((m, i) => {
      const p = sparks[i]
      if (!p) return
      if (isPickup) p.vel.y += dt * 2.2
      else p.vel.y -= grav * dt
      p.vel.multiplyScalar(1 - dt * (isExplosion ? 1.6 : 2.2))
      p.pos.addScaledVector(p.vel, dt)
      m.position.copy(p.pos)
      m.scale.setScalar(Math.max(0.001, (1 - t) * p.size * 10))
    })
    const smokeMeshes = groupRef.current.children.filter((c) => c.name === 'smoke')
    smokeMeshes.forEach((m, i) => {
      const p = smokes[i]
      if (!p) return
      p.pos.addScaledVector(p.vel, dt)
      m.position.copy(p.pos)
      const s = (0.4 + t * 1.5) * p.size * 2
      m.scale.setScalar(Math.max(0.001, s))
      if (m.material) m.material.opacity = 0.34 * (1 - t)
    })
    if (lightRef.current) lightRef.current.intensity = Math.max(0, (1 - t * 2.2)) * (isExplosion ? 26 : 8)
  })

  return (
    <group ref={groupRef} position={position}>
      {sparks.map((p, i) => (
        <mesh key={i} name="spark" position={p.pos}>
          <tetrahedronGeometry args={[0.09]} />
          <meshBasicMaterial color={sparkColor} toneMapped={false} />
        </mesh>
      ))}
      {smokes.map((p, i) => (
        <mesh key={`s${i}`} name="smoke" position={p.pos}>
          <sphereGeometry args={[0.5, 10, 8]} />
          <meshBasicMaterial color="#37312a" transparent opacity={0.34} depthWrite={false} />
        </mesh>
      ))}
      <pointLight ref={lightRef} color={color} intensity={8} distance={7} decay={2} />
    </group>
  )
}
