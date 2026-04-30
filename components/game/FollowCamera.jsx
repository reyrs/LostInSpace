'use client'
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export default function FollowCamera({ playerRef, cameraAngle, shakeRef }) {
  const { camera } = useThree()
  const tmp = useRef(new THREE.Vector3())

  useFrame((state, delta) => {
    if (!playerRef?.current?.position) return
    const p = playerRef.current.position
    const angle = cameraAngle.current
    const dist = 9
    const height = 5
    let sx = 0, sy = 0
    if (shakeRef?.current && shakeRef.current > 0.001) {
      const s = shakeRef.current
      sx = (Math.random() - 0.5) * s
      sy = (Math.random() - 0.5) * s
      shakeRef.current = Math.max(0, s - delta * 4)
    }
    const targetX = p.x - Math.sin(angle) * dist + sx
    const targetZ = p.z - Math.cos(angle) * dist
    const targetY = p.y + height + sy
    camera.position.lerp(tmp.current.set(targetX, targetY, targetZ), Math.min(1, delta * 6))
    camera.lookAt(p.x, p.y + 1, p.z)
  })
  return null
}
