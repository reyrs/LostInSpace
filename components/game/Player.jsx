'use client'
import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sfx } from './sfx'

const GRAVITY = -22
const JUMP_VELOCITY = 11
const MOVE_SPEED = 7.5
const PLAYER_RADIUS = 0.45

export default function Player({ playerRef, keys, onFall, mobileInput, platformsRef, spawnRef }) {
  const groupRef = useRef()
  const velocity = useRef(new THREE.Vector3(0, 0, 0))
  const onGround = useRef(false)
  const facing = useRef(0)
  const { camera } = useThree()

  // expose pos to parent
  useEffect(() => {
    if (playerRef) playerRef.current = {
      position: new THREE.Vector3(0, 3, 0),
      reset: (sp) => {
        const s = sp || (spawnRef?.current ?? [0, 3, 0])
        if (groupRef.current) {
          groupRef.current.position.set(s[0], s[1], s[2])
          velocity.current.set(0, 0, 0)
        }
      },
      facing: facing,
    }
  }, [playerRef, spawnRef])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const dt = Math.min(delta, 0.05)
    const g = groupRef.current

    // Get input
    let ix = 0, iz = 0
    if (keys.current.w) iz -= 1
    if (keys.current.s) iz += 1
    if (keys.current.a) ix -= 1
    if (keys.current.d) ix += 1
    if (mobileInput?.current) {
      ix += mobileInput.current.x
      iz += mobileInput.current.y
    }

    // Camera relative movement (yaw only)
    const camDir = new THREE.Vector3()
    camera.getWorldDirection(camDir)
    camDir.y = 0
    camDir.normalize()
    const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize()

    const move = new THREE.Vector3()
    move.addScaledVector(camDir, -iz)
    move.addScaledVector(right, ix)
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(MOVE_SPEED)
      facing.current = Math.atan2(move.x, move.z)
    }

    velocity.current.x = move.x
    velocity.current.z = move.z
    velocity.current.y += GRAVITY * dt

    // Jump
    if ((keys.current.space || mobileInput?.current?.jump) && onGround.current) {
      velocity.current.y = JUMP_VELOCITY
      onGround.current = false
      sfx.jump()
      if (mobileInput?.current) mobileInput.current.jump = false
    }

    // Apply velocity
    g.position.x += velocity.current.x * dt
    g.position.z += velocity.current.z * dt
    const newY = g.position.y + velocity.current.y * dt

    // Platform collision: only top-of-platform support
    onGround.current = false
    const px = g.position.x, pz = g.position.z
    const feetY = newY // origin is feet
    let landedY = null
    const PLATS = platformsRef?.current || []
    for (const p of PLATS) {
      const [cx, cy, cz] = p.pos
      const [sw, sh, sd] = p.size
      const top = cy + sh / 2
      const minX = cx - sw / 2 - PLAYER_RADIUS
      const maxX = cx + sw / 2 + PLAYER_RADIUS
      const minZ = cz - sd / 2 - PLAYER_RADIUS
      const maxZ = cz + sd / 2 + PLAYER_RADIUS
      if (px >= minX && px <= maxX && pz >= minZ && pz <= maxZ) {
        const prevY = g.position.y
        if (prevY >= top - 0.05 && feetY <= top + 0.01 && velocity.current.y <= 0) {
          if (landedY === null || top > landedY) landedY = top
        }
      }
    }
    if (landedY !== null) {
      const wasInAir = !onGround.current && velocity.current.y < -2
      g.position.y = landedY
      velocity.current.y = 0
      onGround.current = true
      if (wasInAir) sfx.land()
    } else {
      g.position.y = newY
    }

    // Walk bob on body parts (children index 0-6 inside group)
    const moving = move.lengthSq() > 0 && onGround.current
    if (g.children.length > 0) {
      const t = state.clock.elapsedTime
      const bob = moving ? Math.sin(t * 14) * 0.08 : 0
      const swing = moving ? Math.sin(t * 14) * 0.45 : 0
      // body, helmet, visor, backpack
      if (g.children[0]) g.children[0].position.y = 0.7 + bob
      if (g.children[1]) g.children[1].position.y = 1.45 + bob
      if (g.children[2]) g.children[2].position.y = 1.45 + bob
      if (g.children[3]) g.children[3].position.y = 0.8 + bob
      // arms swing
      if (g.children[4]) g.children[4].rotation.x = swing
      if (g.children[5]) g.children[5].rotation.x = -swing
      // legs swing
      if (g.children[6]) g.children[6].rotation.x = -swing
      if (g.children[7]) g.children[7].rotation.x = swing
    }

    // Smooth rotation
    if (move.lengthSq() > 0) {
      const cur = g.rotation.y
      let target = facing.current
      let diff = target - cur
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      g.rotation.y = cur + diff * Math.min(1, dt * 12)
    }

    // Fall off world
    if (g.position.y < -25) {
      const s = spawnRef?.current ?? [0, 5, 0]
      g.position.set(s[0], s[1], s[2])
      velocity.current.set(0, 0, 0)
      if (onFall) onFall()
    }

    // expose position
    if (playerRef?.current) {
      playerRef.current.position.copy(g.position)
    }
  })

  return (
    <group ref={groupRef} position={[0, 3, 0]}>
      {/* Astronaut placeholder */}
      {/* Body */}
      <mesh position={[0, 0.7, 0]} castShadow>
        <capsuleGeometry args={[0.35, 0.7, 4, 8]} />
        <meshStandardMaterial color="#e8e8ee" />
      </mesh>
      {/* Helmet */}
      <mesh position={[0, 1.45, 0]} castShadow>
        <sphereGeometry args={[0.32, 16, 16]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.6} roughness={0.2} />
      </mesh>
      {/* Visor highlight */}
      <mesh position={[0, 1.45, 0.18]} rotation={[0, 0, 0]}>
        <sphereGeometry args={[0.25, 16, 16, 0, Math.PI]} />
        <meshStandardMaterial color="#66ccff" emissive="#3399ff" emissiveIntensity={0.4} metalness={0.8} roughness={0.1} />
      </mesh>
      {/* Backpack */}
      <mesh position={[0, 0.8, -0.3]} castShadow>
        <boxGeometry args={[0.55, 0.7, 0.25]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>
      {/* Arms */}
      <mesh position={[0.45, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.12, 0.45, 4, 8]} />
        <meshStandardMaterial color="#e8e8ee" />
      </mesh>
      <mesh position={[-0.45, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.12, 0.45, 4, 8]} />
        <meshStandardMaterial color="#e8e8ee" />
      </mesh>
      {/* Legs */}
      <mesh position={[0.18, 0.15, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.35, 4, 8]} />
        <meshStandardMaterial color="#d8d8e0" />
      </mesh>
      <mesh position={[-0.18, 0.15, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.35, 4, 8]} />
        <meshStandardMaterial color="#d8d8e0" />
      </mesh>
    </group>
  )
}
