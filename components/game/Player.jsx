'use client'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sfx } from './sfx'
import { metalTex, threeTexture } from '@/lib/textures'
import { terrainHeight } from '@/lib/terrain'

const GRAVITY = -24
const JUMP_VELOCITY = 11.5
const WALK_SPEED = 7.4
const SPRINT_MULT = 1.5
const ADS_MULT = 0.55
const PLAYER_RADIUS = 0.42
const JET_TIME = 2.4 // seconds of boost from full tank

function dampAngle(cur, target, lambda, dt) {
  let diff = target - cur
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return cur + diff * (1 - Math.exp(-lambda * dt))
}

export default function Player({ playerRef, keys, mobileInput, platformsRef, spawnRef, cameraAngle, cameraPitch, combatRef, cameraMode = 'tps', obstaclesRef }) {
  const groupRef = useRef()
  const torsoRef = useRef()
  const headRef = useRef()
  const armRRef = useRef()
  const armLRef = useRef()
  const legRRef = useRef()
  const legLRef = useRef()
  const rifleRef = useRef()
  const muzzleRef = useRef()
  const flashRef = useRef()
  const flashLightRef = useRef()
  const jetLRef = useRef()
  const jetRRef = useRef()
  const spotRef = useRef()
  const spotTargetRef = useRef()
  const backpackRef = useRef()

  const velocity = useRef(new THREE.Vector3(0, 0, 0))
  const facing = useRef(Math.PI)
  const onGround = useRef(false)
  const coyote = useRef(0)
  const jumpBuffer = useRef(0)
  const prevSpace = useRef(false)
  const prevDash = useRef(false)
  const fuel = useRef(1)
  const dashCd = useRef(0)
  const slideT = useRef(0)
  const walkPhase = useRef(0)
  const stepAcc = useRef(0)
  const landT = useRef(0)
  const flashT = useRef(0)
  const lastShotId = useRef(-1)
  const jetWasOn = useRef(false)
  const suitMap = useMemo(() => threeTexture(metalTex(31)), [])

  useEffect(() => {
    if (spotRef.current && spotTargetRef.current) spotRef.current.target = spotTargetRef.current
  }, [])

  // FPS mode: hide helmet/backpack/chest so the eye camera never clips the
  // body; arms, legs and the rifle stay as a proper FPS viewmodel.
  useEffect(() => {
    const fps = cameraMode === 'fps'
    if (headRef.current) headRef.current.visible = !fps
    if (backpackRef.current) backpackRef.current.visible = !fps
    if (armRRef.current) armRRef.current.visible = !fps
    if (armLRef.current) armLRef.current.visible = !fps
    if (torsoRef.current) {
      torsoRef.current.children.forEach((ch) => { if (ch.isMesh) ch.visible = !fps })
    }
  }, [cameraMode])

  useEffect(() => {
    if (playerRef) {
      playerRef.current = {
        position: new THREE.Vector3(0, 3, 0),
        muzzle: muzzleRef,
        velocity,
        facing,
        reset: (sp) => {
          const s = sp || (spawnRef?.current ?? [0, 3, 0])
          if (groupRef.current) groupRef.current.position.set(s[0], s[1], s[2])
          velocity.current.set(0, 0, 0)
          fuel.current = 1
          dashCd.current = 0
          slideT.current = 0
          if (jetWasOn.current) { sfx.jetpack(false); jetWasOn.current = false }
        },
      }
    }
  }, [playerRef, spawnRef])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const dt = Math.min(delta, 0.05)
    const g = groupRef.current
    const k = keys.current || {}
    const mob = mobileInput?.current || {}
    const combat = combatRef?.current || {}

    // --- input -----------------------------------------------------------
    let ix = 0, iz = 0
    if (k.w) iz -= 1
    if (k.s) iz += 1
    if (k.a) ix -= 1
    if (k.d) ix += 1
    if (mob.x || mob.y) { ix += mob.x; iz += mob.y }
    const ads = !!combat.ads
    const wantSprint = !!k.shift && !ads && iz < 0.1
    const sprinting = wantSprint && (ix !== 0 || iz !== 0)

    const camAngle = cameraAngle?.current ?? facing.current
    const camDir = new THREE.Vector3(Math.sin(camAngle), 0, Math.cos(camAngle))
    const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0))

    const move = new THREE.Vector3()
    if (ix !== 0 || iz !== 0) {
      move.addScaledVector(camDir, -iz).addScaledVector(right, ix).normalize()
    }
    const ultPhase = combat.ult?.phase
    const ultSlow = ultPhase === 'charge' ? 0.35 : ultPhase === 'fire' ? 0.55 : 1
    const speed = WALK_SPEED * (ads ? ADS_MULT : sprinting ? SPRINT_MULT : 1) * ultSlow
    const desired = move.clone().multiplyScalar(speed)

    // --- dash / slide ------------------------------------------------------
    dashCd.current = Math.max(0, dashCd.current - dt)
    const dashHeld = !!(k.dash || mob.dash)
    const dashPressed = dashHeld && !prevDash.current
    prevDash.current = dashHeld
    if (dashPressed) {
      if (mob.dash) mobileInput.current.dash = false
      if (dashCd.current <= 0) {
        const dir = move.lengthSq() > 0 ? move : new THREE.Vector3(Math.sin(facing.current), 0, Math.cos(facing.current))
        velocity.current.x = dir.x * 17
        velocity.current.z = dir.z * 17
        if (onGround.current) { velocity.current.y = Math.max(velocity.current.y, 1.5); slideT.current = 0.45 }
        dashCd.current = 1.1
        sfx.dash()
        if (combatRef?.current) combatRef.current.slide = 0.45
      }
    }
    slideT.current = Math.max(0, slideT.current - dt)
    const sliding = slideT.current > 0

    // --- knockback impulse from enemy hits -----------------------------------
    if (combat.pendingKnock) {
      velocity.current.x += combat.pendingKnock.x
      velocity.current.z += combat.pendingKnock.z
      if (onGround.current) velocity.current.y = Math.max(velocity.current.y, 2.2)
      combat.pendingKnock = null
    }

    // --- horizontal velocity (snappy ground, drifting air) -----------------
    const lambda = sliding ? 1.2 : onGround.current ? 11 : 2.6
    velocity.current.x = THREE.MathUtils.damp(velocity.current.x, desired.x, lambda, dt)
    velocity.current.z = THREE.MathUtils.damp(velocity.current.z, desired.z, lambda, dt)

    // --- jump buffering + coyote -------------------------------------------
    const spaceHeld = !!(k.space || mob.jump || mob.jet)
    if (spaceHeld && !prevSpace.current) jumpBuffer.current = 0.13
    if (mob.jumpPressed) { jumpBuffer.current = 0.13; }
    prevSpace.current = spaceHeld
    jumpBuffer.current -= dt
    coyote.current = onGround.current ? 0.12 : Math.max(0, coyote.current - dt)

    if (jumpBuffer.current > 0 && coyote.current > 0) {
      velocity.current.y = JUMP_VELOCITY
      onGround.current = false
      coyote.current = 0
      jumpBuffer.current = 0
      sfx.jump()
    }

    // --- jetpack ------------------------------------------------------------
    const jetting = !onGround.current && spaceHeld && fuel.current > 0 && velocity.current.y < 7.5 && jumpBuffer.current <= 0
    if (jetting) {
      fuel.current = Math.max(0, fuel.current - dt / JET_TIME)
      velocity.current.y = THREE.MathUtils.damp(velocity.current.y, 7.2, 7, dt)
      if (move.lengthSq() > 0) {
        velocity.current.x += move.x * 13 * dt
        velocity.current.z += move.z * 13 * dt
      }
    } else if (onGround.current) {
      fuel.current = Math.min(1, fuel.current + dt / 1.4)
    }
    if (jetting !== jetWasOn.current) {
      jetWasOn.current = jetting
      sfx.jetpack(jetting)
    }
    const jetFlick = jetting ? 0.9 + Math.sin(state.clock.elapsedTime * 47) * 0.18 : 0
    if (jetLRef.current) { jetLRef.current.visible = jetting; jetLRef.current.scale.set(1, Math.max(0.001, jetFlick), 1) }
    if (jetRRef.current) { jetRRef.current.visible = jetting; jetRRef.current.scale.set(1, Math.max(0.001, jetFlick * 0.9), 1) }

    if (!jetting) velocity.current.y += GRAVITY * dt
    velocity.current.y = Math.max(velocity.current.y, -38)

    // --- integrate + platform collision (top surface only) ------------------
    g.position.x += velocity.current.x * dt
    g.position.z += velocity.current.z * dt
    const prevY = g.position.y
    const newY = prevY + velocity.current.y * dt
    const wasGrounded = onGround.current
    const fallSpeed = velocity.current.y
    onGround.current = false
    let landedY = null
    const PLATS = platformsRef?.current || []
    for (const p of PLATS) {
      const [cx, cy, cz] = p.pos
      const [sw, sh, sd] = p.size
      const top = cy + sh / 2
      if (g.position.x >= cx - sw / 2 - PLAYER_RADIUS && g.position.x <= cx + sw / 2 + PLAYER_RADIUS &&
          g.position.z >= cz - sd / 2 - PLAYER_RADIUS && g.position.z <= cz + sd / 2 + PLAYER_RADIUS) {
        if (prevY >= top - 0.06 && newY <= top + 0.01 && velocity.current.y <= 0) {
          if (landedY === null || top > landedY) landedY = top
        }
      }
    }
    // Open-world terrain ground + gentle step-up for slopes.
    if (velocity.current.y <= 0 && Math.abs(g.position.x) < 78 && Math.abs(g.position.z) < 78) {
      const terrY = terrainHeight(g.position.x, g.position.z)
      const crossing = prevY >= terrY - 0.06 && newY <= terrY + 0.01
      const stepUp = newY < terrY && prevY >= terrY - 0.55 && prevY <= terrY + 0.3
      if (crossing || stepUp) landedY = landedY === null ? terrY : Math.max(landedY, terrY)
    }
    if (landedY !== null) {
      if (!wasGrounded && fallSpeed < -3.5) {
        landT.current = 1
        sfx.land()
        if (combatRef?.current) combatRef.current.landDip = Math.min(1, Math.abs(fallSpeed) / 18)
      }
      g.position.y = landedY
      velocity.current.y = 0
      onGround.current = true
    } else {
      g.position.y = newY
    }

    // Circular obstacles (ship hull, pillars) + world bound at the rim.
    const OBS = obstaclesRef?.current || []
    for (const o of OBS) {
      const dx = g.position.x - o.x, dz = g.position.z - o.z
      const rr = o.r + PLAYER_RADIUS
      const d2 = dx * dx + dz * dz
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2)
        g.position.x = o.x + (dx / d) * rr
        g.position.z = o.z + (dz / d) * rr
      }
    }
    const rad = Math.hypot(g.position.x, g.position.z)
    if (rad > 62) { g.position.x *= 62 / rad; g.position.z *= 62 / rad }

    // --- facing ---------------------------------------------------------------
    let targetFacing = facing.current
    if (ads || cameraMode === 'fps') targetFacing = Math.atan2(camDir.x, camDir.z)
    else if (move.lengthSq() > 0) targetFacing = Math.atan2(move.x, move.z)
    facing.current = dampAngle(facing.current, targetFacing, ads ? 18 : 12, dt)
    g.rotation.y = facing.current

    // --- procedural body animation -------------------------------------------
    const hSpeed = Math.hypot(velocity.current.x, velocity.current.z)
    const moving = hSpeed > 0.6
    if (onGround.current && moving) walkPhase.current += dt * (4 + hSpeed * 1.15)
    const phase = walkPhase.current
    const swing = onGround.current && moving ? Math.sin(phase) : 0
    const clerk = onGround.current && moving ? Math.sin(phase) * 0.035 : 0

    landT.current = Math.max(0, landT.current - dt * 3.2)
    const squash = 1 - landT.current * 0.13
    g.scale.set(2 - squash > 1 ? 1 + landT.current * 0.05 : 1, squash, 1 + landT.current * 0.05)

    if (mob.jump && onGround.current) { /* consumed via jump buffer edge above */ }

    // footsteps
    if (onGround.current && moving) {
      stepAcc.current += hSpeed * dt
      if (stepAcc.current > 2.3) { stepAcc.current = 0; sfx.step() }
    }

    // muzzle flash trigger from page firing
    const shotId = combatRef?.current?.shotId ?? -1
    if (shotId !== lastShotId.current) { lastShotId.current = shotId; flashT.current = 1 }
    flashT.current = Math.max(0, flashT.current - dt * 14)
    if (flashRef.current) {
      flashRef.current.visible = flashT.current > 0.05
      flashRef.current.material.opacity = flashT.current * 0.95
      flashRef.current.rotation.z = state.clock.elapsedTime * 20
      const fs = 0.7 + flashT.current * 0.7
      flashRef.current.scale.set(fs, fs, fs)
    }
    if (flashLightRef.current) flashLightRef.current.intensity = flashT.current * 16

    // torso / limbs (aim pitch tilts torso, arms and rifle like a TPS rig)
    const recoil = combatRef?.current?.recoil || 0
    const aimPitchSin = Math.sin(cameraPitch?.current ?? 0.34)
    const aiming = ads || cameraMode === 'fps'
    if (torsoRef.current) {
      const lean = sliding ? -0.5 : ads ? 0.06 : sprinting ? 0.2 : moving ? 0.09 : 0.02
      const pitchLean = aiming ? aimPitchSin * 0.45 : 0
      torsoRef.current.rotation.x = THREE.MathUtils.damp(torsoRef.current.rotation.x, lean + pitchLean + recoil * 0.05, 10, dt)
      torsoRef.current.position.y = 1.02 + clerk - (sliding ? 0.28 : 0) - landT.current * 0.08
    }
    if (headRef.current) headRef.current.rotation.x = ads ? -0.06 + aimPitchSin * 0.3 : 0.04
    // Pose blending: walk cycle ↔ slide ↔ air/jet pose, damped together.
    const airPose = !onGround.current
    const legLT = sliding ? 0.9 : airPose ? (jetting ? 0.55 : -0.35) : swing * 0.75
    const legRT = sliding ? -0.25 : airPose ? (jetting ? 0.4 : 0.3) : -swing * 0.75
    if (legLRef.current) legLRef.current.rotation.x = THREE.MathUtils.damp(legLRef.current.rotation.x, legLT, 14, dt)
    if (legRRef.current) legRRef.current.rotation.x = THREE.MathUtils.damp(legRRef.current.rotation.x, legRT, 14, dt)
    // Foot planting: sample terrain under each boot, offset hip height and
    // pitch the boot to the slope so feet stay glued to the ground.
    {
      const fwdX = Math.sin(facing.current), fwdZ = Math.cos(facing.current)
      const rgtX = fwdZ, rgtZ = -fwdX
      const plant = (legRef, lx) => {
        if (!legRef.current) return
        const fx = g.position.x + rgtX * lx
        const fz = g.position.z + rgtZ * lx
        const dy = THREE.MathUtils.clamp(terrainHeight(fx, fz) - g.position.y, -0.3, 0.3) * (onGround.current ? 0.85 : 0.1)
        legRef.current.position.y = 0.98 + dy
        const boot = legRef.current.children[3]
        if (boot) {
          const gh = terrainHeight(fx + fwdX * 0.22, fz + fwdZ * 0.22)
          const gb = terrainHeight(fx - fwdX * 0.22, fz - fwdZ * 0.22)
          boot.rotation.x = -Math.atan2(gh - gb, 0.44) * 0.75
        }
      }
      plant(legLRef, 0.19)
      plant(legRRef, -0.19)
    }
    if (armRRef.current) armRRef.current.rotation.x = (ads ? -1.42 : -1.08) + aimPitchSin * (aiming ? 0.55 : 0.12) - (ultPhase === 'charge' ? 0.5 : 0)
    if (armLRef.current) armLRef.current.rotation.x = (ads ? -1.3 : -0.78 - swing * 0.1) + aimPitchSin * (aiming ? 0.5 : 0.1)
    if (rifleRef.current) {
      const fps = cameraMode === 'fps'
      const targetX = fps ? (ads ? -0.17 : -0.3) : -0.34
      rifleRef.current.position.x = THREE.MathUtils.damp(rifleRef.current.position.x, targetX, 14, dt)
      rifleRef.current.position.z = (fps ? 1.35 : 0.35) - recoil * 0.07
      rifleRef.current.position.y = (fps ? (ads ? 0.3 : 0.18) : 0.46) + recoil * 0.02
      rifleRef.current.rotation.x = aimPitchSin * (fps ? 0.45 : aiming ? 0.85 : 0.35) - recoil * 0.09 - (ultPhase === 'charge' ? 0.55 : 0)
    }

    // --- expose to parent / combat HUD ---------------------------------------
    if (playerRef?.current) playerRef.current.position.copy(g.position)
    if (combatRef?.current) {
      const c = combatRef.current
      c.moving = moving
      c.sprinting = sprinting
      c.grounded = onGround.current
      c.jetting = jetting
      c.fuel = fuel.current
      c.dashCd = dashCd.current / 1.1
      c.speedNorm = Math.min(1, hSpeed / 12)
      if (c.slide > 0) c.slide = Math.max(0, c.slide - dt)
      if (c.landDip > 0) c.landDip = Math.max(0, c.landDip - dt * 2.4)
    }

    if (g.position.y < -25) {
      const s = spawnRef?.current ?? [0, 5, 0]
      g.position.set(s[0], s[1], s[2])
      velocity.current.set(0, 0, 0)
      fuel.current = 1
    }
  })

  const suit = { map: suitMap || undefined, color: '#cfd0c6', roughness: 0.68, metalness: 0.18 }
  return (
    <group ref={groupRef} position={[0, 3, 0]}>
      {/* Legs (hip pivots) */}
      <group ref={legLRef} position={[0.19, 0.98, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.11, 0.52, 10]} />
          <meshStandardMaterial {...suit} color="#8b8d84" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.68, 0]} castShadow>
          <cylinderGeometry args={[0.105, 0.09, 0.44, 10]} />
          <meshStandardMaterial {...suit} color="#7c7e74" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.5, 0.13]}>
          <boxGeometry args={[0.16, 0.18, 0.05]} />
          <meshStandardMaterial color="#45484a" metalness={0.6} roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.94, 0.06]} castShadow>
          <boxGeometry args={[0.19, 0.13, 0.32]} />
          <meshStandardMaterial color="#3a3c3a" metalness={0.3} roughness={0.7} />
        </mesh>
      </group>
      <group ref={legRRef} position={[-0.19, 0.98, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.11, 0.52, 10]} />
          <meshStandardMaterial {...suit} color="#8b8d84" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.68, 0]} castShadow>
          <cylinderGeometry args={[0.105, 0.09, 0.44, 10]} />
          <meshStandardMaterial {...suit} color="#7c7e74" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.5, 0.13]}>
          <boxGeometry args={[0.16, 0.18, 0.05]} />
          <meshStandardMaterial color="#45484a" metalness={0.6} roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.94, 0.06]} castShadow>
          <boxGeometry args={[0.19, 0.13, 0.32]} />
          <meshStandardMaterial color="#3a3c3a" metalness={0.3} roughness={0.7} />
        </mesh>
      </group>

      {/* Hips */}
      <mesh position={[0, 1.02, 0]} castShadow>
        <RoundedBox args={[0.54, 0.3, 0.36]} radius={0.08} smoothness={2}>
          <meshStandardMaterial {...suit} color="#9a9c92" roughness={0.75} />
        </RoundedBox>
      </mesh>

      {/* Torso */}
      <group ref={torsoRef} position={[0, 1.02, 0]}>
        <mesh position={[0, 0.4, 0]} castShadow>
          <RoundedBox args={[0.64, 0.74, 0.44]} radius={0.1} smoothness={3}>
            <meshStandardMaterial {...suit} />
          </RoundedBox>
        </mesh>
        {/* Chest plate */}
        <mesh position={[0, 0.42, 0.24]} castShadow>
          <RoundedBox args={[0.52, 0.52, 0.09]} radius={0.04} smoothness={2}>
            <meshStandardMaterial color="#42474b" metalness={0.72} roughness={0.38} map={suitMap || undefined} />
          </RoundedBox>
        </mesh>
        <mesh position={[0, 0.58, 0.3]}>
          <boxGeometry args={[0.52, 0.07, 0.02]} />
          <meshStandardMaterial color="#a8562a" metalness={0.3} roughness={0.5} />
        </mesh>
        <mesh position={[-0.17, 0.3, 0.3]}>
          <boxGeometry args={[0.12, 0.05, 0.02]} />
          <meshStandardMaterial color="#dcefe4" emissive="#bfe6d2" emissiveIntensity={2.2} />
        </mesh>

        {/* Backpack with twin tanks + jet nozzles */}
        <group ref={backpackRef} position={[0, 0.42, -0.3]}>
          <RoundedBox args={[0.58, 0.8, 0.27]} radius={0.07} smoothness={2} castShadow>
            <meshStandardMaterial {...suit} color="#83867c" roughness={0.6} metalness={0.35} />
          </RoundedBox>
          {[-0.16, 0.16].map((x) => (
            <group key={x} position={[x, 0.05, -0.2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.11, 0.11, 0.62, 12]} />
                <meshStandardMaterial color="#b7bab0" metalness={0.9} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.34, 0]}>
                <sphereGeometry args={[0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#9ea198" metalness={0.9} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.42, 0]}>
                <cylinderGeometry args={[0.055, 0.085, 0.2, 10]} />
                <meshStandardMaterial color="#33353a" metalness={0.85} roughness={0.35} />
              </mesh>
            </group>
          ))}
          {/* Jet flames: solid white core, pale blue sheath */}
          <group ref={jetLRef} position={[-0.16, -0.52, -0.2]} visible={false}>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.15, 0.75, 12]} />
              <meshBasicMaterial color="#9fd0ff" transparent opacity={0.35} blending={2} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.075, 0.45, 10]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
          </group>
          <group ref={jetRRef} position={[0.16, -0.52, -0.2]} visible={false}>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.15, 0.75, 12]} />
              <meshBasicMaterial color="#9fd0ff" transparent opacity={0.35} blending={2} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.075, 0.45, 10]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
          </group>
        </group>

        {/* Head / helmet */}
        <group ref={headRef} position={[0, 0.95, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.34, 24, 18]} />
            <meshStandardMaterial {...suit} roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.01, 0.17]} scale={[0.82, 0.62, 0.55]}>
            <sphereGeometry args={[0.3, 24, 18]} />
            <meshPhysicalMaterial color="#5a3410" metalness={0.9} roughness={0.07} clearcoat={1} clearcoatRoughness={0.08} emissive="#7a3c10" emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.05, 8, 20]} />
            <meshStandardMaterial color="#4a4d4a" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[-0.33, 0.14, 0.1]}>
            <boxGeometry args={[0.06, 0.08, 0.12]} />
            <meshStandardMaterial color="#e8f2e8" emissive="#dfeee2" emissiveIntensity={2.4} />
          </mesh>
        </group>

        {/* Arms (shoulder pivots) */}
        <group ref={armRRef} position={[-0.43, 0.66, 0.02]}>
          <mesh position={[0.03, -0.14, 0]} castShadow>
            <RoundedBox args={[0.22, 0.2, 0.26]} radius={0.06} smoothness={2}>
              <meshStandardMaterial color="#4b4f52" metalness={0.65} roughness={0.42} />
            </RoundedBox>
          </mesh>
          <mesh position={[0, -0.34, 0]} castShadow>
            <cylinderGeometry args={[0.105, 0.09, 0.52, 10]} />
            <meshStandardMaterial {...suit} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.62, 0.02]} castShadow>
            <boxGeometry args={[0.15, 0.16, 0.18]} />
            <meshStandardMaterial color="#3d4042" metalness={0.4} roughness={0.6} />
          </mesh>
        </group>
        <group ref={armLRef} position={[0.43, 0.66, 0.02]}>
          <mesh position={[-0.03, -0.14, 0]} castShadow>
            <RoundedBox args={[0.22, 0.2, 0.26]} radius={0.06} smoothness={2}>
              <meshStandardMaterial color="#4b4f52" metalness={0.65} roughness={0.42} />
            </RoundedBox>
          </mesh>
          <mesh position={[0, -0.34, 0]} castShadow>
            <cylinderGeometry args={[0.105, 0.09, 0.52, 10]} />
            <meshStandardMaterial {...suit} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.62, 0.02]} castShadow>
            <boxGeometry args={[0.15, 0.16, 0.18]} />
            <meshStandardMaterial color="#3d4042" metalness={0.4} roughness={0.6} />
          </mesh>
        </group>

        {/* Rifle */}
        <group ref={rifleRef} position={[-0.34, 0.5, 0.35]}>
          <mesh castShadow>
            <RoundedBox args={[0.13, 0.2, 0.85]} radius={0.03} smoothness={2}>
              <meshStandardMaterial color="#2f3336" metalness={0.85} roughness={0.34} map={suitMap || undefined} />
            </RoundedBox>
          </mesh>
          <mesh position={[0, -0.01, 0.55]} castShadow>
            <boxGeometry args={[0.1, 0.13, 0.52]} />
            <meshStandardMaterial color="#3d4145" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.02, 0.98]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.033, 0.033, 0.5, 10]} />
            <meshStandardMaterial color="#24272a" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.02, 1.24]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.052, 0.052, 0.13, 10]} />
            <meshStandardMaterial color="#33373b" metalness={0.9} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.12, 0.98]}>
            <boxGeometry args={[0.03, 0.12, 0.03]} />
            <meshStandardMaterial color="#222528" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.19, 0.98]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshStandardMaterial color="#3a1008" emissive="#ff5a3c" emissiveIntensity={3} />
          </mesh>
          <mesh position={[0, 0.2, 0.12]} castShadow>
            <RoundedBox args={[0.09, 0.13, 0.24]} radius={0.02} smoothness={2}>
              <meshStandardMaterial color="#26292c" metalness={0.8} roughness={0.35} />
            </RoundedBox>
          </mesh>
          <mesh position={[0, 0.2, 0.25]}>
            <circleGeometry args={[0.033, 12]} />
            <meshStandardMaterial color="#1a2c26" emissive="#57c8ae" emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[0, -0.24, 0.16]} rotation={[0.28, 0, 0]} castShadow>
            <boxGeometry args={[0.07, 0.3, 0.13]} />
            <meshStandardMaterial color="#3a3e42" metalness={0.75} roughness={0.42} />
          </mesh>
          <mesh position={[0.02, -0.2, -0.18]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[0.07, 0.22, 0.09]} />
            <meshStandardMaterial color="#2b2e31" metalness={0.7} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.01, -0.52]} castShadow>
            <boxGeometry args={[0.09, 0.16, 0.3]} />
            <meshStandardMaterial color="#33373b" metalness={0.8} roughness={0.42} />
          </mesh>
          <mesh position={[0.075, 0.05, 0.1]}>
            <boxGeometry args={[0.02, 0.07, 0.18]} />
            <meshStandardMaterial color="#2a1503" emissive="#ff9a3c" emissiveIntensity={1.4} />
          </mesh>
          {/* Muzzle + flash */}
          <object3D ref={muzzleRef} position={[0, 0.02, 1.34]} />
          <mesh ref={flashRef} position={[0, 0.02, 1.48]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
            <coneGeometry args={[0.17, 0.52, 6]} />
            <meshBasicMaterial color="#ffd9a0" transparent opacity={0} blending={2} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight ref={flashLightRef} position={[0, 0.05, 1.5]} color="#ffc37a" intensity={0} distance={7} decay={2} />
        </group>

        {/* Helmet light (spotlight) */}
        <spotLight
          ref={spotRef}
          position={[0.3, 0.95, 0.35]}
          color="#ffe3b8"
          intensity={26}
          distance={26}
          angle={0.46}
          penumbra={0.65}
          decay={1.4}
        />
        <object3D ref={spotTargetRef} position={[0.1, 0.4, 7]} />
      </group>
    </group>
  )
}
