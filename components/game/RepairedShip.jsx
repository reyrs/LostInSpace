'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ShipModel } from './BrokenShip'
import { terrainHeight, WORLD } from '@/lib/terrain'

const BASE_Y = terrainHeight(WORLD.ship.x, WORLD.ship.z)

export default function RepairedShip({ active }) {
  const ref = useRef()
  const flameOuter = useRef()
  const flameCore = useRef()
  const t = useRef(0)
  useFrame((state, delta) => {
    if (!ref.current || !active) return
    t.current += delta
    const rise = Math.min(1, t.current / 3)
    const eased = 1 - Math.pow(1 - rise, 3)
    ref.current.position.y = BASE_Y + eased * 7
    ref.current.rotation.x = -eased * 0.22
    const flick = 1 + Math.sin(state.clock.elapsedTime * 42) * 0.1 + Math.sin(state.clock.elapsedTime * 17) * 0.06
    if (flameOuter.current) flameOuter.current.scale.set(1, flick, 1)
    if (flameCore.current) flameCore.current.scale.set(1, 1 + Math.sin(state.clock.elapsedTime * 55) * 0.14, 1)
  })
  if (!active) return null
  return (
    <group ref={ref} position={[WORLD.ship.x, BASE_Y, WORLD.ship.z]} rotation={[0, 0.7, 0]}>
      <ShipModel repaired />
      {/* Engine flame: solid white-hot core inside a pale blue sheath */}
      <group position={[0, 1.25, -2.55]}>
        <mesh ref={flameOuter} position={[0, -1.1, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.52, 2.3, 16]} />
          <meshBasicMaterial color="#9fd0ff" transparent opacity={0.32} blending={2} depthWrite={false} />
        </mesh>
        <mesh ref={flameCore} position={[0, 0, -0.62]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.27, 1.35, 14]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>
      <pointLight color="#bcd8ff" intensity={26} distance={15} decay={2} position={[0, 1.2, -3]} />
    </group>
  )
}
