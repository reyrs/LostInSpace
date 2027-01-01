'use client'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { stoneTex, metalTex, planetTex, threeTexture, stoneNormalTex, stoneRoughTex } from '@/lib/textures'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { terrainHeight, WORLD } from '@/lib/terrain'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Authored trekking paths (spawn → mid → cave / ruins, spawn → ship).
// Used for sandy path tinting on the terrain and grass thinning on paths.
const PATHS = [[[0, 26], [0, -2]], [[0, -2], [-17, -13]], [[0, -2], [15, -19]], [[0, 26], [-6, 18]]]
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const len2 = dx * dx + dz * dz || 1e-6
  let t = ((px - ax) * dx + (pz - az) * dz) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t))
}
function pathDistance(x, z) {
  let m = 1e9
  for (const [[ax, az], [bx, bz]] of PATHS) m = Math.min(m, segDist(x, z, ax, az, bx, bz))
  return m
}

function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SKY = ['#030509', '#2b3644', '#55402c', '#0a0806']
const PLANET = { pos: [-42, 18, -90], r: 15, seed: 7, colors: ['#77685a', '#9a8468', '#4c463f'] }
const MOON = { pos: [46, 27, -84], r: 4 }

function makeSkyTexture() {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = 64; c.height = 512
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, SKY[0])
  grad.addColorStop(0.4, SKY[1])
  grad.addColorStop(0.5, SKY[2])
  grad.addColorStop(0.57, SKY[3])
  grad.addColorStop(1, SKY[3])
  g.fillStyle = grad; g.fillRect(0, 0, 64, 512)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function displacedRockGeometry(seed, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(1, detail)
  const rand = mulberry(seed)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  const seen = new Map()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`
    if (!seen.has(key)) seen.set(key, 0.72 + rand() * 0.55)
    v.multiplyScalar(seen.get(key))
    pos.setXYZ(i, v.x, v.y * 0.78, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

// Continuous heightfield mesh. Vertex colours blend sand→rock by slope and
// height so the stone texture reads as terrain, not a tiled slab.
function TerrainMesh() {
  const map = useMemo(() => {
    const t = threeTexture(stoneTex(3))
    if (t) t.repeat.set(22, 22)
    return t
  }, [])
  const normalMap = useMemo(() => {
    const t = threeTexture(stoneNormalTex(3), { srgb: false })
    if (t) t.repeat.set(22, 22)
    return t
  }, [])
  const roughMap = useMemo(() => {
    const t = threeTexture(stoneRoughTex(3), { srgb: false })
    if (t) t.repeat.set(22, 22)
    return t
  }, [])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(150, 150, 110, 110)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)))
    }
    g.computeVertexNormals()
    const norm = g.attributes.normal
    const colors = new Float32Array(pos.count * 3)
    const cSand = new THREE.Color('#9a8a74')
    const cRock = new THREE.Color('#5f594f')
    const cHigh = new THREE.Color('#7d7466')
    const cMoss = new THREE.Color('#5c6b3f')
    const cPath = new THREE.Color('#b39b78')
    const tmp = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const slope = 1 - norm.getY(i)
      tmp.copy(cSand).lerp(cRock, Math.min(1, slope * 2.8))
      if (y > 3) tmp.lerp(cHigh, Math.min(1, (y - 3) / 8) * 0.6)
      // Biome tinting (ecotope-style): moss in moist low ground, sand on paths.
      const moist = 0.5 + 0.5 * Math.sin(x * 0.08 + Math.sin(z * 0.06) * 2.1) * Math.sin(z * 0.07 + 1.3)
      if (moist > 0.52 && y < 2.2) tmp.lerp(cMoss, Math.min(1, (moist - 0.52) * 2.2) * (1 - slope) * 0.8)
      const pd = pathDistance(x, z)
      if (pd < 2.6) tmp.lerp(cPath, (1 - pd / 2.6) * 0.7)
      // Baked-style AO: concavities (neighbour average above this point) darken.
      const cav = (terrainHeight(x - 1.3, z) + terrainHeight(x + 1.3, z) + terrainHeight(x, z - 1.3) + terrainHeight(x, z + 1.3)) / 4 - y
      const ao = Math.max(0.55, Math.min(1, 1 - Math.max(0, cav) * 1.5))
      const n = (0.92 + 0.08 * Math.sin(x * 0.7 + z * 0.31) * Math.sin(x * 0.13 - z * 0.41)) * ao
      colors[i * 3] = tmp.r * n
      colors[i * 3 + 1] = tmp.g * n
      colors[i * 3 + 2] = tmp.b * n
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial map={map || undefined} normalMap={normalMap || undefined} normalScale={[0.9, 0.9]} roughnessMap={roughMap || undefined} vertexColors roughness={1} metalness={0} />
    </mesh>
  )
}

// Wind-blown dust motes drifting across the valley (wraps at the rim).
function DustWind() {
  const ref = useRef()
  const geo = useMemo(() => {
    const N = 340
    const arr = new Float32Array(N * 3)
    const rand = mulberry(555)
    for (let i = 0; i < N; i++) {
      const x = (rand() - 0.5) * 116
      const z = (rand() - 0.5) * 116
      arr[i * 3] = x
      arr[i * 3 + 1] = terrainHeight(x, z) + 0.3 + rand() * 3.2
      arr[i * 3 + 2] = z
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3))
    return g
  }, [])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const a = geo.attributes.position
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i) + dt * 1.7
      let z = a.getZ(i) + dt * 0.4
      if (x > 58) x -= 116
      if (z > 58) z -= 116
      const lift = 0.3 + ((i * 37) % 10) / 10 * 2.4
      a.setXYZ(i, x, terrainHeight(x, z) + lift, z)
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.09} color="#c9a87c" transparent opacity={0.32} depthWrite={false} sizeAttenuation />
    </points>
  )
}

export default function Environment({ mapId, platforms = [] }) {
  const distantRef = useRef()
  const surfaceRef = useRef()
  const shrubRef = useRef()
  const stalactiteRef = useRef()
  const debrisRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const skyTex = useMemo(() => makeSkyTexture(), [])
  const planetMap = useMemo(() => {
    const tex = threeTexture(planetTex(PLANET.seed, ...PLANET.colors))
    if (tex) tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    return tex
  }, [])
  const rockGeo = useMemo(() => displacedRockGeometry(1234, 1), [])
  const pondReflector = useMemo(() => {
    const r = new Reflector(new THREE.CircleGeometry(4.3, 28), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x8fa8a2,
    })
    r.rotation.x = -Math.PI / 2
    return r
  }, [])
  const stoneMap = useMemo(() => threeTexture(stoneTex(3)), [])
  const metalMap = useMemo(() => threeTexture(metalTex(4)), [])

  const caveY = terrainHeight(WORLD.cave.x, WORLD.cave.z)
  const ruinsY = (dx, dz) => terrainHeight(WORLD.ruins.x + dx, WORLD.ruins.z + dz)

  const distantIslands = useMemo(() => {
    const rand = mulberry(777)
    return Array.from({ length: 42 }, () => {
      const a = rand() * Math.PI * 2
      const r = 62 + rand() * 45
      return {
        pos: [Math.cos(a) * r, -4 + rand() * 24, Math.sin(a) * r - 10],
        scale: 2.2 + rand() * 5.5,
        rot: [rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6],
      }
    })
  }, [])

  const surfaceRocks = useMemo(() => {
    const rand = mulberry(4242)
    const out = []
    for (let i = 0; i < 240; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 54
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      out.push({ pos: [x, terrainHeight(x, z) + 0.06, z], scale: 0.16 + rand() * 0.45, rotY: rand() * Math.PI * 2 })
    }
    return out
  }, [])

  const shrubs = useMemo(() => {
    const rand = mulberry(999)
    const out = []
    for (let i = 0; i < 420; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 54
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      out.push({ pos: [x, terrainHeight(x, z) + 0.22, z], scale: 0.6 + rand() * 0.9, rotY: rand() * Math.PI * 2 })
    }
    return out
  }, [])

  const stalactites = useMemo(() => {
    const rand = mulberry(31337)
    return Array.from({ length: 30 }, () => {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 10.2
      const x = WORLD.cave.x + Math.cos(a) * r
      const z = WORLD.cave.z + Math.sin(a) * r
      const len = 2.5 + rand() * 2.8
      const domeTop = caveY + 0.62 * Math.sqrt(Math.max(1, 13 * 13 - r * r))
      return { pos: [x, domeTop - len / 2 + 0.6, z], len, rad: 0.4 + rand() * 0.7 }
    })
  }, [caveY])

  const debris = useMemo(() => {
    const rand = mulberry(2024)
    return Array.from({ length: 26 }, () => {
      const x = WORLD.ship.x + (rand() - 0.5) * 11
      const z = WORLD.ship.z + (rand() - 0.5) * 11
      return {
        pos: [x, terrainHeight(x, z) + 0.1, z],
        rot: [(rand() - 0.5) * 0.3, rand() * Math.PI, (rand() - 0.5) * 0.3],
        s: [0.4 + rand() * 1.4, 0.06, 0.25 + rand() * 0.7],
      }
    })
  }, [])

  useLayoutEffect(() => {
    if (distantRef.current) {
      distantIslands.forEach((d, i) => {
        dummy.position.set(...d.pos); dummy.rotation.set(...d.rot); dummy.scale.setScalar(d.scale)
        dummy.updateMatrix(); distantRef.current.setMatrixAt(i, dummy.matrix)
      })
      distantRef.current.instanceMatrix.needsUpdate = true
    }
    if (surfaceRef.current) {
      surfaceRocks.forEach((d, i) => {
        dummy.position.set(...d.pos); dummy.rotation.set(0, d.rotY, 0); dummy.scale.setScalar(d.scale)
        dummy.updateMatrix(); surfaceRef.current.setMatrixAt(i, dummy.matrix)
      })
      surfaceRef.current.instanceMatrix.needsUpdate = true
    }
    if (shrubRef.current) {
      shrubs.forEach((d, i) => {
        dummy.position.set(...d.pos); dummy.rotation.set(0, d.rotY, 0); dummy.scale.setScalar(d.scale)
        dummy.updateMatrix(); shrubRef.current.setMatrixAt(i, dummy.matrix)
      })
      shrubRef.current.instanceMatrix.needsUpdate = true
    }
    if (stalactiteRef.current) {
      stalactites.forEach((d, i) => {
        dummy.position.set(...d.pos); dummy.rotation.set(Math.PI, 0, 0); dummy.scale.set(d.rad, d.len, d.rad)
        dummy.updateMatrix(); stalactiteRef.current.setMatrixAt(i, dummy.matrix)
      })
      stalactiteRef.current.instanceMatrix.needsUpdate = true
    }
    if (debrisRef.current) {
      debris.forEach((d, i) => {
        dummy.position.set(...d.pos); dummy.rotation.set(...d.rot); dummy.scale.set(...d.s)
        dummy.updateMatrix(); debrisRef.current.setMatrixAt(i, dummy.matrix)
      })
      debrisRef.current.instanceMatrix.needsUpdate = true
    }
  }, [dummy, distantIslands, surfaceRocks, shrubs, stalactites, debris])

  return (
    <group>
      {/* Sky dome */}
      <mesh scale={[220, 160, 220]}>
        <sphereGeometry args={[1, 24, 16]} />
        {skyTex ? (
          <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
        ) : (
          <meshBasicMaterial color="#05070c" side={THREE.BackSide} fog={false} depthWrite={false} />
        )}
      </mesh>

      {/* Planet + moon */}
      <group position={PLANET.pos}>
        <mesh>
          <sphereGeometry args={[PLANET.r, 40, 28]} />
          <meshStandardMaterial map={planetMap || undefined} color="#9a8a76" roughness={1} metalness={0} fog={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2.4, 0, 0.35]}>
          <torusGeometry args={[PLANET.r * 1.55, PLANET.r * 0.07, 8, 64]} />
          <meshStandardMaterial color="#8a7a66" roughness={0.9} transparent opacity={0.55} fog={false} />
        </mesh>
      </group>
      <mesh position={MOON.pos}>
        <sphereGeometry args={[MOON.r, 24, 18]} />
        <meshStandardMaterial map={stoneMap || undefined} color="#8f8b84" roughness={1} flatShading fog={false} />
      </mesh>

      {/* Open-world terrain + scatter */}
      <TerrainMesh />
      <GrassField />
      <AlienTrees />
      {/* Pond: true planar reflection (mirrored scene render at 512px) */}
      <primitive object={pondReflector} position={[WORLD.pond.x, terrainHeight(WORLD.pond.x, WORLD.pond.z) + 0.38, WORLD.pond.z]} />
      {/* Horizon spire landmark (northwest silhouette) */}
      <group position={[-40, terrainHeight(-40, -40), -40]}>
        <mesh position={[0, 6.5, 0]} rotation={[0.1, 0, 0.12]} castShadow>
          <coneGeometry args={[2.3, 15, 7]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#6a6258" roughness={1} flatShading />
        </mesh>
        <mesh position={[2.6, 5, 1.2]} rotation={[-0.08, 0, -0.2]} castShadow>
          <coneGeometry args={[1.4, 11, 7]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#5d564c" roughness={1} flatShading />
        </mesh>
        <mesh position={[-2.2, 3.5, 2]} rotation={[0.15, 0, 0.25]} castShadow>
          <coneGeometry args={[1.1, 8, 6]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#554e44" roughness={1} flatShading />
        </mesh>
        <mesh position={[0.4, 14.6, 0.3]}>
          <octahedronGeometry args={[0.4, 0]} />
          <meshStandardMaterial color="#3a2c1c" emissive="#ff9a3c" emissiveIntensity={1.6} />
        </mesh>
      </group>
      <instancedMesh ref={distantRef} args={[undefined, undefined, distantIslands.length]} geometry={rockGeo}>
        <meshStandardMaterial map={stoneMap || undefined} color="#7d7668" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={surfaceRef} args={[undefined, undefined, surfaceRocks.length]} geometry={rockGeo} castShadow receiveShadow>
        <meshStandardMaterial map={stoneMap || undefined} color="#857d6f" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={shrubRef} args={[undefined, undefined, shrubs.length]} castShadow>
        <coneGeometry args={[0.32, 0.7, 6]} />
        <meshPhysicalMaterial color="#5f6d45" roughness={1} flatShading sheen={0.6} sheenRoughness={0.6} sheenColor="#9ab36a" />
      </instancedMesh>
      <SunShafts />
      <instancedMesh ref={debrisRef} args={[undefined, undefined, debris.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={metalMap || undefined} color="#7d7f7a" metalness={0.75} roughness={0.45} />
      </instancedMesh>
      <DustWind />

      {/* Crystal Cave zone (northwest): dome with a south-east entrance gap */}
      <group position={[WORLD.cave.x, caveY, WORLD.cave.z]}>
        <group rotation={[0, 0.9, 0]}>
          <mesh scale={[1, 0.62, 1]} receiveShadow>
            <sphereGeometry args={[13, 28, 18, Math.PI * 0.32, Math.PI * 1.5]} />
            <meshStandardMaterial map={stoneMap || undefined} color="#5d564c" roughness={1} side={THREE.BackSide} />
          </mesh>
        </group>
        <instancedMesh ref={stalactiteRef} args={[undefined, undefined, stalactites.length]}>
          <coneGeometry args={[1, 1, 7]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#4a4339" roughness={1} flatShading />
        </instancedMesh>
        <mesh position={[2.5, 5.2, 1.5]} rotation={[0.16, 0, 0.1]}>
          <coneGeometry args={[1.6, 11, 18, 1, true]} />
          <meshBasicMaterial color="#d8c49a" transparent opacity={0.05} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[6.5, 0.7, 3]} rotation={[0.4, 0.8, 0.2]} castShadow>
          <dodecahedronGeometry args={[1.3, 0]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#554e44" roughness={1} flatShading />
        </mesh>
        <mesh position={[3, 0.5, 6.5]} rotation={[0.2, 0.3, 0.5]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#4d4740" roughness={1} flatShading />
        </mesh>
      </group>

      {/* Space Ruins zone (northeast) */}
      <group>
        <Pillar pos={[WORLD.ruins.x - 4.6, ruinsY(-4.6, -3.6), WORLD.ruins.z - 3.6]} h={3.4} tilt={0.05} stoneMap={stoneMap} />
        <Pillar pos={[WORLD.ruins.x + 5.3, ruinsY(5.3, -3.4), WORLD.ruins.z - 3.4]} h={2.1} tilt={-0.09} stoneMap={stoneMap} />
        <Pillar pos={[WORLD.ruins.x - 5.2, ruinsY(-5.2, -5) + 0.35, WORLD.ruins.z - 5]} h={1.1} tilt={Math.PI / 2.2} stoneMap={stoneMap} />
        <Pillar pos={[WORLD.ruins.x + 5.4, ruinsY(5.4, 4.6), WORLD.ruins.z + 4.6]} h={4.2} tilt={0.03} stoneMap={stoneMap} />
        <mesh position={[WORLD.ruins.x, ruinsY(0, -6.2) + 0.6, WORLD.ruins.z - 6.2]} castShadow receiveShadow>
          <torusGeometry args={[3.1, 0.34, 10, 28, Math.PI * 1.15]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#6e5f4c" roughness={0.95} />
        </mesh>
        <mesh position={[WORLD.ruins.x + 3.1, ruinsY(3.1, -6.2) + 0.2, WORLD.ruins.z - 6.2]} castShadow receiveShadow>
          <boxGeometry args={[0.8, 1.4, 0.8]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#665746" roughness={0.95} />
        </mesh>
        {[[7.5, 6.5], [-8, 7]].map(([dx, dz], i) => (
          <group key={i} position={[WORLD.ruins.x + dx, ruinsY(dx, dz), WORLD.ruins.z + dz]} rotation={[0, i * 0.7, 0]}>
            <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.62, 3.4, 4]} />
              <meshStandardMaterial map={stoneMap || undefined} color="#5d5040" roughness={0.95} flatShading />
            </mesh>
            <mesh position={[0, 0.7, 0.46]}>
              <boxGeometry args={[0.09, 1.9, 0.03]} />
              <meshStandardMaterial color="#3a2c1c" emissive="#ff9a3c" emissiveIntensity={1.4} />
            </mesh>
            <mesh position={[0, 3.55, 0]}>
              <octahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#ff9a3c" emissive="#ff9a3c" emissiveIntensity={1.2} metalness={0.4} roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>

      <Sparkles count={170} scale={[95, 24, 95]} position={[0, 7, 0]} size={2.2} speed={0.22} opacity={0.45} color="#c9a87c" />
    </group>
  )
}

// Fake volumetric sun shafts: additive cones aligned with the key-light
// direction (from SunRig offset 18,30,12), placed at landmark sightlines.
function SunShafts() {
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(18, 30, 12).normalize()
  ), [])
  const shafts = [
    { pos: [WORLD.ruins.x, terrainHeight(WORLD.ruins.x, WORLD.ruins.z - 7) + 7, WORLD.ruins.z - 7], r: 3.2 },
    { pos: [-19, terrainHeight(-19, -15) + 6, -15], r: 2.6 },
    { pos: [-2, terrainHeight(-2, 20) + 8, 20], r: 3.6 },
  ]
  return (
    <group>
      {shafts.map((s, i) => (
        <mesh key={i} quaternion={quat} position={s.pos}>
          <coneGeometry args={[s.r, 20, 18, 1, true]} />
          <meshBasicMaterial color="#ffdfae" transparent opacity={0.045} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

// Dense instanced grass tufts (5 blades each) with a two-layer wind shader:
// small high-frequency sway + slow gust fronts rolling across the field.
// Placement is terrain-aware: density thins on paths and steep slopes, and
// tufts in moist low ground are tinted lush green vs dry yellow elsewhere.
function GrassField() {
  const ref = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const uTime = useMemo(() => ({ value: 0 }), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayH = smoothstep(0.0, 0.55, position.y);
         float ph = instanceMatrix[3][0] * 0.35 + instanceMatrix[3][2] * 0.28;
         transformed.x += (sin(uTime * 1.4 + ph) * 0.6 + sin(uTime * 0.45 + ph * 0.33) * 0.5) * swayH * 0.07;
         transformed.z += cos(uTime * 1.15 + ph * 1.3) * swayH * 0.035;`
      )
    }
    return m
  }, [uTime])
  const geo = useMemo(() => {
    const blades = []
    for (let i = 0; i < 5; i++) {
      const b = new THREE.ConeGeometry(0.055, 0.55, 4)
      const a = i * 1.26
      b.translate(0, 0.26, 0)
      b.rotateZ((i - 2) * 0.24)
      b.rotateY(a)
      b.translate(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07)
      blades.push(b)
    }
    return mergeGeometries(blades)
  }, [])
  const data = useMemo(() => {
    const rand = mulberry(2027)
    const out = []
    let guard = 0
    while (out.length < 2200 && guard++ < 40000) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 55
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      const y = terrainHeight(x, z)
      if (Math.abs(terrainHeight(x + 0.6, z) - y) > 0.32) continue
      if (pathDistance(x, z) < 1.1 && rand() > 0.12) continue
      if (Math.hypot(x - WORLD.ship.x, z - WORLD.ship.z) < 3.2) continue
      out.push({ x, y, z, s: 0.7 + rand() * 0.9, rot: rand() * Math.PI * 2, t: rand() })
    }
    return out
  }, [])
  useLayoutEffect(() => {
    if (!ref.current) return
    const cOlive = new THREE.Color('#6a7a3f')
    const cDry = new THREE.Color('#a3905a')
    const cLush = new THREE.Color('#4d6b34')
    const c = new THREE.Color()
    data.forEach((d, i) => {
      dummy.position.set(d.x, d.y - 0.03, d.z)
      dummy.rotation.set(0, d.rot, 0)
      dummy.scale.setScalar(d.s)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      const moist = 0.5 + 0.5 * Math.sin(d.x * 0.08 + Math.sin(d.z * 0.06) * 2.1) * Math.sin(d.z * 0.07 + 1.3)
      c.copy(cOlive).lerp(cDry, d.t * 0.7)
      if (moist > 0.6 && d.y < 2) c.lerp(cLush, 0.5)
      ref.current.setColorAt(i, c)
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [data, dummy])
  useFrame((state) => { uTime.value = state.clock.elapsedTime })
  return <instancedMesh ref={ref} args={[undefined, undefined, data.length]} geometry={geo} material={mat} receiveShadow />
}

// Alien trees: bent trunks with flattened canopy blobs, instanced as two
// meshes (trunks + canopies) with per-instance colour variation.
function AlienTrees() {
  const trunkRef = useRef()
  const canopyRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const trunkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.13, 0.3, 3.4, 7)
    g.translate(0, 1.7, 0)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      p.setX(i, p.getX(i) + Math.pow(y / 3.4, 2) * 0.7)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const canopyGeo = useMemo(() => displacedRockGeometry(77, 1), [])
  const trees = useMemo(() => {
    const rand = mulberry(42424)
    const pois = [WORLD.ship, WORLD.cave, WORLD.ruins, WORLD.spawn, WORLD.enginePart, WORLD.navPart, WORLD.hyperPart]
    const out = []
    let guard = 0
    while (out.length < 16 && guard++ < 2000) {
      const a = rand() * Math.PI * 2
      const r = 12 + Math.sqrt(rand()) * 38
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      if (pois.some((p) => Math.hypot(x - p.x, z - p.z) < 7)) continue
      if (pathDistance(x, z) < 3.5) continue
      out.push({ x, z, y: terrainHeight(x, z), s: 0.85 + rand() * 0.7, rot: rand() * Math.PI * 2, t: rand() })
    }
    return out
  }, [])
  useLayoutEffect(() => {
    if (!trunkRef.current || !canopyRef.current) return
    const cA = new THREE.Color('#5d6d3f')
    const cB = new THREE.Color('#7a7d45')
    const c = new THREE.Color()
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y - 0.1, t.z)
      dummy.rotation.set(0, t.rot, 0)
      dummy.scale.setScalar(t.s)
      dummy.updateMatrix()
      trunkRef.current.setMatrixAt(i, dummy.matrix)
      const bendX = Math.cos(t.rot) * 0.7 * t.s
      const bendZ = -Math.sin(t.rot) * 0.7 * t.s
      const blobs = [[0.7, 3.45, 0.1, 1.25], [-0.5, 3.2, -0.25, 0.95], [0.15, 3.8, 0.45, 0.85]]
      blobs.forEach(([ox, oy, oz, bs], j) => {
        const rx = ox * Math.cos(t.rot) - oz * Math.sin(t.rot)
        const rz = ox * Math.sin(t.rot) + oz * Math.cos(t.rot)
        dummy.position.set(t.x + bendX + rx * t.s, t.y + oy * t.s, t.z + bendZ + rz * t.s)
        dummy.rotation.set(0, t.rot + j, 0)
        dummy.scale.set(bs * t.s * 1.35, bs * t.s * 0.72, bs * t.s * 1.35)
        dummy.updateMatrix()
        canopyRef.current.setMatrixAt(i * 3 + j, dummy.matrix)
        c.copy(cA).lerp(cB, (t.t + j * 0.22) % 1)
        canopyRef.current.setColorAt(i * 3 + j, c)
      })
    })
    trunkRef.current.instanceMatrix.needsUpdate = true
    canopyRef.current.instanceMatrix.needsUpdate = true
    if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true
  }, [trees, dummy])
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} geometry={trunkGeo} castShadow>
        <meshStandardMaterial color="#4a3a2c" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[undefined, undefined, trees.length * 3]} geometry={canopyGeo} castShadow>
        <meshStandardMaterial color="#ffffff" roughness={1} flatShading />
      </instancedMesh>
    </group>
  )
}

function Pillar({ pos, h, tilt, stoneMap }) {
  return (
    <group position={pos} rotation={[0, 0, tilt]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.44, h, 10]} />
        <meshStandardMaterial map={stoneMap || undefined} color="#776650" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[1, 0.28, 1]} />
        <meshStandardMaterial map={stoneMap || undefined} color="#655743" roughness={0.95} />
      </mesh>
      <mesh position={[0, h + 0.05, 0]} castShadow>
        <boxGeometry args={[0.95, 0.22, 0.95]} />
        <meshStandardMaterial map={stoneMap || undefined} color="#6e5f4b" roughness={0.95} />
      </mesh>
    </group>
  )
}
