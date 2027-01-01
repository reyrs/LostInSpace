'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sfx } from './sfx'

// "Darkness Beam" ultimate, adapted from the reference VFX:
//  phase=charge (0.9s): crimson orb grows over the muzzle with a ring of
//    orbiting shards + particles spiralling inward, rising-pitch riser SFX.
//  phase=fire (1.6s): massive beam along the aim direction — solid white-hot
//    core, red inner sheath, rotating streak planes, shard cone spraying
//    from the muzzle, red light wash. The last 0.35s it collapses/flickers
//    into a dashed dissipating line (like the reference's tail).
// Damage reuses the bullet pool: the beam spawns tracer rifle bolts along
// its path every tick, so enemy/boss hit reactions (armor, headshots) apply.
const CHARGE_TIME = 0.9
const FIRE_TIME = 1.6
const BEAM_LEN = 42

export default function UltimateBeam({ playerRef, cameraAngle, cameraPitch, combatRef, bulletsRef, shakeRef }) {
  const groupRef = useRef()
  const orbRef = useRef()
  const ringRef = useRef()
  const orbLightRef = useRef()
  const beamRef = useRef()
  const streaksRef = useRef()
  const beamLightRef = useRef()
  const shardsRef = useRef()
  const convergeRef = useRef()
  const prevPhase = useRef('idle')
  const tickAcc = useRef(0)

  const tmpOrigin = useMemo(() => new THREE.Vector3(), [])
  const tmpDir = useMemo(() => new THREE.Vector3(), [])
  const tmpV = useMemo(() => new THREE.Vector3(), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const coreMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 2.1), transparent: true, toneMapped: false }), [])
  const innerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.22, 0.12), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [])
  const outerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.08, 0.1), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), [])

  const shardData = useMemo(() => Array.from({ length: 36 }, () => ({
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: Math.random() * 0.5, maxLife: 0.35 + Math.random() * 0.3, spin: (Math.random() - 0.5) * 14, scale: 0.5 + Math.random() * 1.1,
  })), [])
  const convergeData = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    angle: (i / 22) * Math.PI * 2, radius: 1.2 + Math.random() * 0.7, speed: 2.2 + Math.random() * 1.6, yOff: (Math.random() - 0.5) * 0.8,
  })), [])

  const spawnBolt = (origin, dir) => {
    const list = bulletsRef?.current
    if (!list) return
    const slot = list.find((b) => !b.alive)
    if (!slot) return
    slot.alive = true
    slot.life = 0.65
    slot.pos.copy(origin).addScaledVector(dir, 1.1)
    slot.pos.x += (Math.random() - 0.5) * 0.9
    slot.pos.y += (Math.random() - 0.5) * 0.9
    slot.pos.z += (Math.random() - 0.5) * 0.9
    slot.vel.copy(dir).multiplyScalar(65)
    slot.vel.x += (Math.random() - 0.5) * 2.4
    slot.vel.y += (Math.random() - 0.5) * 2.4
    slot.vel.z += (Math.random() - 0.5) * 2.4
  }

  useFrame((state, delta) => {
    const combat = combatRef?.current
    const ult = combat?.ult
    if (!groupRef.current || !ult || !playerRef?.current?.position) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    // External cancel (death/settings/map change): stop the beam sound too.
    if (prevPhase.current !== 'idle' && ult.phase === 'idle') sfx.ultBeam(false)
    prevPhase.current = ult.phase

    if (ult.phase === 'idle') {
      groupRef.current.visible = false
      return
    }
    groupRef.current.visible = true

    const p = playerRef.current.position
    if (playerRef.current.muzzle?.current) playerRef.current.muzzle.current.getWorldPosition(tmpOrigin)
    else tmpOrigin.set(p.x, p.y + 1.4, p.z)

    const yaw = cameraAngle.current
    const pitch = cameraPitch?.current ?? 0.34
    const cosP = Math.cos(pitch)
    tmpDir.set(Math.sin(yaw) * cosP, -Math.sin(pitch), Math.cos(yaw) * cosP).normalize()

    groupRef.current.position.copy(tmpOrigin)
    tmpV.copy(tmpOrigin).add(tmpDir)
    groupRef.current.lookAt(tmpV)

    ult.t += dt
    const k = Math.max(0, Math.min(1, ult.t / (ult.phase === 'charge' ? CHARGE_TIME : FIRE_TIME)))

    // ---- charge ------------------------------------------------------------
    if (ult.phase === 'charge') {
      if (beamRef.current) beamRef.current.visible = false
      if (orbRef.current) {
        orbRef.current.visible = true
        orbRef.current.position.set(0, 0.35 + k * 0.3, 0.55)
        const s = 0.25 + (1 - Math.pow(1 - k, 3)) * 0.95
        const pulse = 1 + Math.sin(t * 26) * 0.06 * k
        orbRef.current.scale.setScalar(s * pulse)
      }
      if (ringRef.current) {
        ringRef.current.rotation.z += dt * (3 + k * 11)
        ringRef.current.rotation.x = Math.sin(t * 2.1) * 0.35
        const rs = 0.6 + k * 0.9
        ringRef.current.scale.set(rs, rs, rs)
      }
      if (convergeRef.current) {
        convergeData.forEach((c, i) => {
          const a = c.angle + t * c.speed * (1 + k * 2)
          const r = c.radius * (1 - k * 0.55)
          dummy.position.set(Math.cos(a) * r, 0.35 + k * 0.3 + c.yOff * (1 - k * 0.5), 0.55 + Math.sin(a) * r * 0.6)
          dummy.rotation.set(a, a * 1.7, 0)
          dummy.scale.setScalar(0.5 + k * 0.8)
          dummy.updateMatrix()
          convergeRef.current.setMatrixAt(i, dummy.matrix)
        })
        convergeRef.current.instanceMatrix.needsUpdate = true
      }
      if (orbLightRef.current) orbLightRef.current.intensity = 3 + k * 34 + Math.sin(t * 30) * k * 5
      if (k > 0.72 && shakeRef) shakeRef.current = Math.max(shakeRef.current, 0.06)
      if (ult.t >= CHARGE_TIME) {
        ult.phase = 'fire'
        ult.t = 0
        tickAcc.current = 0
        sfx.ultBeamStart()
        sfx.ultBeam(true)
        if (shakeRef) shakeRef.current = Math.max(shakeRef.current, 0.45)
      }
      return
    }

    // ---- fire ----------------------------------------------------------------
    if (orbRef.current) orbRef.current.visible = false
    if (beamRef.current) beamRef.current.visible = true
    const ft = ult.t
    const fade = ft > FIRE_TIME - 0.35 ? Math.max(0, 1 - (ft - (FIRE_TIME - 0.35)) / 0.35) : 1
    const popIn = Math.min(1, ft / 0.09)
    const dashFlicker = fade < 1 ? (Math.sin(ft * 46) > 0.1 ? 1 : 0.25) : 1
    const radiusMul = (0.55 + popIn * 0.45) * (0.35 + 0.65 * fade) * dashFlicker * (1 + Math.sin(t * 63) * 0.12)

    coreMat.opacity = fade
    innerMat.opacity = 0.85 * fade
    outerMat.opacity = 0.32 * fade
    if (beamRef.current) {
      beamRef.current.scale.set(radiusMul, radiusMul, popIn)
    }
    if (streaksRef.current) {
      streaksRef.current.rotation.z += dt * 6.5
      streaksRef.current.visible = fade > 0.04
      streaksRef.current.children.forEach((m) => { if (m.material) m.material.opacity = 0.85 * fade })
    }
    if (beamLightRef.current) beamLightRef.current.intensity = (26 + Math.sin(t * 47) * 7) * fade * popIn

    // shard cone spraying from the muzzle
    if (shardsRef.current) {
      shardData.forEach((s, i) => {
        s.life -= dt
        if (s.life <= 0) {
          s.life = s.maxLife
          s.pos.set(0, 0, 0.4)
          const spread = 0.38
          s.vel.set((Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread, 1).normalize().multiplyScalar(16 + Math.random() * 16)
        }
        s.pos.addScaledVector(s.vel, dt)
        dummy.position.copy(s.pos)
        dummy.rotation.set(s.spin * s.life, s.spin * s.life * 1.3, 0)
        const lf = Math.max(0, s.life / s.maxLife)
        dummy.scale.setScalar(s.scale * lf * fade)
        dummy.updateMatrix()
        shardsRef.current.setMatrixAt(i, dummy.matrix)
      })
      shardsRef.current.instanceMatrix.needsUpdate = true
      shardsRef.current.visible = fade > 0.05
    }

    if (shakeRef) shakeRef.current = Math.max(shakeRef.current, 0.2 * fade)

    // damage ticks: tracer bolts riding the beam
    tickAcc.current += dt
    while (tickAcc.current >= 0.1) {
      tickAcc.current -= 0.1
      for (let i = 0; i < 3; i++) spawnBolt(tmpOrigin, tmpDir)
    }

    if (ult.t >= FIRE_TIME) {
      ult.phase = 'idle'
      ult.t = 0
      groupRef.current.visible = false
      sfx.ultBeam(false)
    }
  })

  return (
    <group ref={groupRef} visible={false}>
      {/* Charge orb */}
      <group ref={orbRef}>
        <mesh>
          <sphereGeometry args={[0.34, 20, 14]} />
          <meshBasicMaterial color="#fff1e0" toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.52, 20, 14]} />
          <meshPhysicalMaterial color="#c81e12" emissive="#ff2a18" emissiveIntensity={1.6} roughness={0.25} transmission={0.35} thickness={1.2} transparent opacity={0.9} />
        </mesh>
        <group ref={ringRef}>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.62, 0.045, 8, 28]} />
            <meshBasicMaterial color={new THREE.Color(2.2, 0.3, 0.18)} toneMapped={false} transparent opacity={0.9} />
          </mesh>
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0]} rotation={[0, 0, a + 0.7]}>
                <tetrahedronGeometry args={[0.13]} />
                <meshBasicMaterial color={new THREE.Color(2.4, 0.35, 0.2)} toneMapped={false} />
              </mesh>
            )
          })}
        </group>
        <instancedMesh ref={convergeRef} args={[undefined, undefined, 22]}>
          <tetrahedronGeometry args={[0.09]} />
          <meshBasicMaterial color={new THREE.Color(2.2, 0.4, 0.22)} toneMapped={false} />
        </instancedMesh>
        <pointLight ref={orbLightRef} color="#ff3520" intensity={3} distance={11} decay={2} />
      </group>

      {/* Beam */}
      <group ref={beamRef} visible={false}>
        <mesh material={coreMat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, BEAM_LEN / 2]}>
          <cylinderGeometry args={[0.16, 0.2, BEAM_LEN, 12, 1, true]} />
        </mesh>
        <mesh material={innerMat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, BEAM_LEN / 2]}>
          <cylinderGeometry args={[0.42, 0.55, BEAM_LEN, 14, 1, true]} />
        </mesh>
        <mesh material={outerMat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, BEAM_LEN / 2]}>
          <cylinderGeometry args={[0.85, 1.15, BEAM_LEN, 16, 1, true]} />
        </mesh>
        <group ref={streaksRef}>
          {Array.from({ length: 6 }).map((_, i) => {
            const a = (i / 6) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.55, Math.sin(a) * 0.55, BEAM_LEN / 2]} rotation={[0, 0, a]}>
                <boxGeometry args={[0.09, 0.16, BEAM_LEN * 0.88]} />
                <meshBasicMaterial color={new THREE.Color(2.3, 0.25, 0.35)} toneMapped={false} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
              </mesh>
            )
          })}
        </group>
        {/* Muzzle burst star */}
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.55, 1.1, 8]} />
          <meshBasicMaterial color={new THREE.Color(2.6, 0.5, 0.3)} toneMapped={false} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <instancedMesh ref={shardsRef} args={[undefined, undefined, 36]}>
          <tetrahedronGeometry args={[0.16]} />
          <meshBasicMaterial color={new THREE.Color(2.4, 0.4, 0.2)} toneMapped={false} />
        </instancedMesh>
        <pointLight ref={beamLightRef} position={[0, 0, 3]} color="#ff3520" intensity={0} distance={20} decay={2} />
      </group>
    </group>
  )
}
