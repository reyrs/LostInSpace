'use client'
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Camera rig with three behaviours:
// - cinematic: slow orbit behind the start menu.
// - TPS (AAA): over-shoulder follow with free vertical pitch. Hip distance
//   8.4m; aiming (RMB) pulls in to 3.4m over the right shoulder, narrows FOV,
//   and the look point extends along the aim direction so the crosshair
//   tracks where the weapon points.
// - FPS: eye-locked camera at the helmet position, wide FOV, ADS zooms to 55
//   while the rifle viewmodel recentres.
// Pitch comes from cameraPitch (dragged vertically): positive = camera high,
// aiming down; negative = aiming up at drones.
export default function FollowCamera({ playerRef, cameraAngle, cameraPitch, shakeRef, combatRef, cinematic = false, reduceShake = false, mode = 'tps' }) {
  const { camera } = useThree()
  const lookTarget = useRef(new THREE.Vector3(0, 2, 0))
  const prevMode = useRef('tps')
  const wasCinematic = useRef(true)
  const tmp = useRef(new THREE.Vector3())
  const UP = useRef(new THREE.Vector3(0, 1, 0))

  useFrame((state, delta) => {
    const p = playerRef?.current?.position
    if (!p) return
    const dt = Math.min(Math.max(delta, 0.0001), 0.05)
    const cam = camera
    const combat = combatRef?.current || {}
    const yaw = cameraAngle.current
    const pitch = cameraPitch?.current ?? 0.34
    const cosP = Math.cos(pitch)
    const aimDir = new THREE.Vector3(Math.sin(yaw) * cosP, -Math.sin(pitch), Math.cos(yaw) * cosP)
    const right = new THREE.Vector3().crossVectors(aimDir, UP.current)
    if (right.lengthSq() > 0.001) right.normalize()
    const portrait = cam.aspect < 1

    let targetFov = 60

    if (cinematic) {
      const a = state.clock.elapsedTime * 0.11 + 0.6
      const orbitR = portrait ? 17.5 : 13
      tmp.current.set(p.x + Math.sin(a) * orbitR, p.y + 5.2, p.z + Math.cos(a) * orbitR)
      cam.position.lerp(tmp.current, Math.min(1, dt * 1.6))
      lookTarget.current.lerp(new THREE.Vector3(p.x, p.y + 1.3, p.z), Math.min(1, dt * 2.5))
      targetFov = 52
    } else {
      // shared impact shake
      let sx = 0, sy = 0
      if (!reduceShake && shakeRef?.current > 0.001) {
        const s = shakeRef.current
        sx = (Math.random() - 0.5) * s * 0.7
        sy = (Math.random() - 0.5) * s * 0.7
        shakeRef.current = Math.max(0, s - dt * 3.2)
      }
      const ads = !!combat.ads
      const recoil = combat.recoil || 0

      if (mode === 'fps') {
        // Eye-locked: just right of the helmet centreline, at eye height.
        tmp.current.set(
          p.x + right.x * 0.24 + sx * 0.3,
          p.y + 1.62 + sy * 0.3,
          p.z + right.z * 0.24
        )
        const look = new THREE.Vector3(
          tmp.current.x + aimDir.x * 12,
          tmp.current.y + aimDir.y * 12 + recoil * 0.35,
          tmp.current.z + aimDir.z * 12
        )
        if (prevMode.current !== 'fps') {
          // Snap on entering FPS so the transition never sweeps through the body.
          cam.position.copy(tmp.current)
          lookTarget.current.copy(look)
        } else {
          const k = 1 - Math.exp(-30 * dt)
          cam.position.lerp(tmp.current, Math.min(1, k))
          lookTarget.current.lerp(look, Math.min(1, dt * 30))
        }
        targetFov = ads ? 55 : combat.sprinting ? 82 : combat.jetting ? 78 : 75
      } else {
        // AAA TPS over-shoulder with pitch.
        const dist = (ads ? 3.4 : 8.4) * (portrait ? 1.45 : 1)
        const shoulder = ads ? 0.95 : 0.45
        const slideDip = combat.slide > 0 ? 0.55 : 0
        const landDip = (combat.landDip || 0) * 0.5
        tmp.current.set(
          p.x - aimDir.x * dist + right.x * shoulder + sx,
          p.y + (ads ? 1.55 : 1.45) - aimDir.y * dist - slideDip - landDip + sy,
          p.z - aimDir.z * dist + right.z * shoulder
        )
        // Never let pitch drop the camera under the island surface.
        tmp.current.y = Math.max(tmp.current.y, p.y + 0.35)
        const look = new THREE.Vector3(
          p.x + aimDir.x * (ads ? 8 : 3),
          p.y + 1.5 + aimDir.y * (ads ? 8 : 3) + recoil * 0.4 - landDip * 0.4,
          p.z + aimDir.z * (ads ? 8 : 3)
        )
        if (wasCinematic.current) {
          // Just left the menu orbit: snap instead of sweeping through the terrain.
          cam.position.copy(tmp.current)
          lookTarget.current.copy(look)
        } else {
          const lambda = ads ? 20 : 6.5
          const k = 1 - Math.exp(-lambda * dt)
          cam.position.lerp(tmp.current, Math.min(1, k))
          lookTarget.current.lerp(look, Math.min(1, dt * (ads ? 24 : 12)))
        }
        if (combat.sprinting && !ads) targetFov = 68
        else if (combat.jetting) targetFov = 64
        else if (ads) targetFov = 47
      }
      if (portrait) targetFov += 6
    }

    prevMode.current = mode
    wasCinematic.current = cinematic
    cam.lookAt(lookTarget.current)
    if (cam instanceof THREE.PerspectiveCamera) {
      const fov = THREE.MathUtils.damp(cam.fov, targetFov, 9, dt)
      if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    }
    if (combatRef?.current && combatRef.current.recoil > 0) {
      combatRef.current.recoil = Math.max(0, combatRef.current.recoil - dt * 2.6)
    }
  })
  return null
}
