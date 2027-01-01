'use client'
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Third-person follow camera with over-shoulder ADS, sprint/jet FOV kick,
// recoil pitch, landing dip and impact shake. When `cinematic` is set it
// slowly orbits the player (used behind the start menu).
export default function FollowCamera({ playerRef, cameraAngle, shakeRef, combatRef, cinematic = false, reduceShake = false }) {
  const { camera } = useThree()
  const lookTarget = useRef(new THREE.Vector3(0, 2, 0))
  const tmp = useRef(new THREE.Vector3())
  const UP = useRef(new THREE.Vector3(0, 1, 0))

  useFrame((state, delta) => {
    const p = playerRef?.current?.position
    if (!p) return
    const dt = Math.min(Math.max(delta, 0.0001), 0.05)
    const cam = camera
    const combat = combatRef?.current || {}

    let targetFov = 60
    if (cinematic) {
      const a = state.clock.elapsedTime * 0.11 + 0.6
      const orbitR = cam.aspect < 1 ? 17.5 : 13
      tmp.current.set(p.x + Math.sin(a) * orbitR, p.y + 5.2, p.z + Math.cos(a) * orbitR)
      cam.position.lerp(tmp.current, Math.min(1, dt * 1.6))
      lookTarget.current.lerp(new THREE.Vector3(p.x, p.y + 1.3, p.z), Math.min(1, dt * 2.5))
      targetFov = 52
    } else {
      const angle = cameraAngle.current
      const ads = !!combat.ads
      const camDir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle))
      const right = new THREE.Vector3().crossVectors(camDir, UP.current)
      const dist = (ads ? 3.4 : 8.4) * (cam.aspect < 1 ? 1.45 : 1)
      const height = ads ? 2.05 : 3.7
      const shoulder = ads ? 0.95 : 0.45

      let sx = 0, sy = 0
      if (!reduceShake && shakeRef?.current > 0.001) {
        const s = shakeRef.current
        sx = (Math.random() - 0.5) * s * 0.7
        sy = (Math.random() - 0.5) * s * 0.7
        shakeRef.current = Math.max(0, s - dt * 3.2)
      }
      const slideDip = combat.slide > 0 ? 0.55 : 0
      const landDip = (combat.landDip || 0) * 0.5
      tmp.current.set(
        p.x - camDir.x * dist + right.x * shoulder + sx,
        p.y + height - slideDip - landDip + sy,
        p.z - camDir.z * dist + right.z * shoulder
      )
      const lambda = ads ? 20 : 6.5
      const k = 1 - Math.exp(-lambda * dt)
      cam.position.lerp(tmp.current, Math.min(1, k))

      const recoil = combat.recoil || 0
      lookTarget.current.lerp(
        new THREE.Vector3(p.x + sx * 0.4, p.y + (ads ? 1.62 : 1.4) + recoil * 0.4 - landDip * 0.4, p.z),
        Math.min(1, dt * (ads ? 24 : 12))
      )
      if (combat.sprinting && !ads) targetFov = 68
      else if (combat.jetting) targetFov = 64
      else if (ads) targetFov = 47
      if (cam.aspect < 1) targetFov += 6
    }
    cam.lookAt(lookTarget.current)
    if (cam instanceof THREE.PerspectiveCamera) {
      const fov = THREE.MathUtils.damp(cam.fov, targetFov, 9, dt)
      if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    }
    // recoil recovery lives here so every consumer decays it once
    if (combatRef?.current && combatRef.current.recoil > 0) {
      combatRef.current.recoil = Math.max(0, combatRef.current.recoil - dt * 2.6)
    }
  })
  return null
}
