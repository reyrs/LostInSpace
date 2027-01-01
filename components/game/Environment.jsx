'use client'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { stoneTex, metalTex, planetTex, threeTexture } from '@/lib/textures'

function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const THEMES = {
  crash_site: {
    sky: ['#030509', '#2b3644', '#55402c', '#0a0806'],
    planet: { pos: [-42, 18, -90], r: 15, seed: 7, colors: ['#77685a', '#9a8468', '#4c463f'] },
    moon: { pos: [46, 27, -84], r: 4 },
    dust: '#c9a87c', dustCount: 140,
  },
  alien_cave: {
    sky: ['#010101', '#0b0a09', '#14110d', '#050505'],
    planet: null,
    moon: null,
    dust: '#8a7a5c', dustCount: 70,
  },
  space_ruins: {
    sky: ['#050507', '#3d2f22', '#6e4f30', '#0b0805'],
    planet: { pos: [44, 16, -88], r: 12, seed: 21, colors: ['#8a6a4a', '#ab8a5c', '#66503a'] },
    moon: { pos: [-42, 25, -80], r: 3.2 },
    dust: '#d8b98a', dustCount: 180,
  },
}

function makeSkyTexture(theme) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = 64; c.height = 512
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, theme.sky[0])
  grad.addColorStop(0.4, theme.sky[1])
  grad.addColorStop(0.5, theme.sky[2])
  grad.addColorStop(0.57, theme.sky[3])
  grad.addColorStop(1, theme.sky[3])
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

export default function Environment({ mapId, platforms = [] }) {
  const theme = THEMES[mapId] || THEMES.crash_site
  const distantRef = useRef()
  const surfaceRef = useRef()
  const stalactiteRef = useRef()
  const debrisRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const skyTex = useMemo(() => makeSkyTexture(theme), [mapId]) // eslint-disable-line react-hooks/exhaustive-deps
  const planetMap = useMemo(() => {
    if (!theme.planet) return null
    const tex = threeTexture(planetTex(theme.planet.seed, ...theme.planet.colors))
    if (tex) tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    return tex
  }, [mapId]) // eslint-disable-line react-hooks/exhaustive-deps
  const rockGeo = useMemo(() => displacedRockGeometry(1234, 1), [])
  const stoneMap = useMemo(() => threeTexture(stoneTex(mapId === 'alien_cave' ? 5 : mapId === 'space_ruins' ? 9 : 3)), [mapId])
  const metalMap = useMemo(() => threeTexture(metalTex(4)), [])

  const distantIslands = useMemo(() => {
    const rand = mulberry(777)
    return Array.from({ length: 42 }, () => {
      const a = rand() * Math.PI * 2
      const r = 48 + rand() * 46
      return {
        pos: [Math.cos(a) * r, -8 + rand() * 26, Math.sin(a) * r - 10],
        scale: 2.2 + rand() * 5.5,
        rot: [rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6],
      }
    })
  }, [])

  const surfaceRocks = useMemo(() => {
    const rand = mulberry(4242)
    const out = []
    platforms.forEach((p) => {
      const n = p.size[0] >= 10 ? 5 : 3
      for (let i = 0; i < n; i++) {
        out.push({
          pos: [
            p.pos[0] + (rand() - 0.5) * (p.size[0] - 1.2),
            p.pos[1] + p.size[1] / 2 + 0.08,
            p.pos[2] + (rand() - 0.5) * (p.size[2] - 1.2),
          ],
          scale: 0.14 + rand() * 0.4,
          rotY: rand() * Math.PI * 2,
        })
      }
    })
    return out
  }, [platforms])

  const stalactites = useMemo(() => {
    const rand = mulberry(31337)
    return Array.from({ length: 46 }, () => {
      const a = rand() * Math.PI * 2, r = 8 + rand() * 38
      return {
        pos: [Math.cos(a) * r, 15 + rand() * 10, Math.sin(a) * r],
        len: 5 + rand() * 11,
        rad: 0.5 + rand() * 1.5,
      }
    })
  }, [])

  const debris = useMemo(() => {
    const rand = mulberry(2024)
    return Array.from({ length: 30 }, () => ({
      pos: [(rand() - 0.5) * 11, 0.56 + rand() * 0.08, (rand() - 0.5) * 11],
      rot: [rand() * 0.4, rand() * Math.PI, rand() * 0.4],
      s: [0.4 + rand() * 1.4, 0.05, 0.25 + rand() * 0.7],
    }))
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
  }, [dummy, distantIslands, surfaceRocks, stalactites, debris])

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
      {theme.planet && (
        <group position={theme.planet.pos}>
          <mesh>
            <sphereGeometry args={[theme.planet.r, 40, 28]} />
            <meshStandardMaterial map={planetMap || undefined} color="#9a8a76" roughness={1} metalness={0} fog={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2.4, 0, 0.35]}>
            <torusGeometry args={[theme.planet.r * 1.55, theme.planet.r * 0.07, 8, 64]} />
            <meshStandardMaterial color="#8a7a66" roughness={0.9} transparent opacity={0.55} fog={false} />
          </mesh>
        </group>
      )}
      {theme.moon && (
        <mesh position={theme.moon.pos}>
          <sphereGeometry args={[theme.moon.r, 24, 18]} />
          <meshStandardMaterial map={stoneMap || undefined} color="#8f8b84" roughness={1} flatShading fog={false} />
        </mesh>
      )}

      {/* Distant floating islands silhouettes */}
      <instancedMesh ref={distantRef} args={[undefined, undefined, distantIslands.length]} geometry={rockGeo} castShadow={false} receiveShadow={false}>
        <meshStandardMaterial map={stoneMap || undefined} color="#7d7668" roughness={1} flatShading />
      </instancedMesh>

      {/* Rocks resting on playable platforms */}
      <instancedMesh ref={surfaceRef} args={[undefined, undefined, Math.max(1, surfaceRocks.length)]} geometry={rockGeo} castShadow receiveShadow>
        <meshStandardMaterial map={stoneMap || undefined} color="#857d6f" roughness={1} flatShading />
      </instancedMesh>

      {mapId === 'crash_site' && (
        <instancedMesh ref={debrisRef} args={[undefined, undefined, debris.length]} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial map={metalMap || undefined} color="#7d7f7a" metalness={0.75} roughness={0.45} />
        </instancedMesh>
      )}

      {mapId === 'alien_cave' && (
        <group>
          {/* Cave shell enclosing the play space */}
          <mesh position={[2, 4, 0]}>
            <sphereGeometry args={[62, 32, 22]} />
            <meshStandardMaterial map={stoneMap || undefined} color="#5d564c" roughness={1} side={THREE.BackSide} />
          </mesh>
          <instancedMesh ref={stalactiteRef} args={[undefined, undefined, stalactites.length]} castShadow={false}>
            <coneGeometry args={[1, 1, 7]} />
            <meshStandardMaterial map={stoneMap || undefined} color="#4a4339" roughness={1} flatShading />
          </instancedMesh>
          {/* faint light shafts from cave cracks */}
          <mesh position={[10, 12, 4]} rotation={[0.16, 0, 0.1]}>
            <coneGeometry args={[2.6, 24, 20, 1, true]} />
            <meshBasicMaterial color="#d8c49a" transparent opacity={0.045} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-13, 11, -7]} rotation={[-0.12, 0, -0.14]}>
            <coneGeometry args={[2, 22, 20, 1, true]} />
            <meshBasicMaterial color="#d8c49a" transparent opacity={0.04} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {mapId === 'space_ruins' && (
        <group>
          {/* Broken pillars on the main island */}
          <Pillar pos={[-4.6, 0.5, -3.6]} h={3.4} tilt={0.05} stoneMap={stoneMap} />
          <Pillar pos={[5.3, 0.5, -3.4]} h={2.1} tilt={-0.09} stoneMap={stoneMap} />
          <Pillar pos={[-5.2, 0.72, -5]} h={1.1} tilt={Math.PI / 2.2} stoneMap={stoneMap} />
          <Pillar pos={[5.4, 0.5, 4.6]} h={4.2} tilt={0.03} stoneMap={stoneMap} />
          {/* Broken arch behind the ship */}
          <mesh position={[0, 0.6, -6.2]} rotation={[0, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[3.1, 0.34, 10, 28, Math.PI * 1.15]} />
            <meshStandardMaterial map={stoneMap || undefined} color="#6e5f4c" roughness={0.95} />
          </mesh>
          <mesh position={[3.1, 0.7, -6.2]} castShadow receiveShadow>
            <boxGeometry args={[0.8, 1.4, 0.8]} />
            <meshStandardMaterial map={stoneMap || undefined} color="#665746" roughness={0.95} />
          </mesh>
          {/* Obelisks with etched light lines */}
          {[[7.5, 6.5], [-8, 7]].map(([x, z], i) => (
            <group key={i} position={[x, 0.5, z]} rotation={[0, i * 0.7, 0]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.42, 0.62, 3.4, 4]} />
                <meshStandardMaterial map={stoneMap || undefined} color="#5d5040" roughness={0.95} flatShading />
              </mesh>
              <mesh position={[0, 0.7, 0.46]}>
                <boxGeometry args={[0.09, 1.9, 0.03]} />
                <meshStandardMaterial color="#3a2c1c" emissive="#ff9a3c" emissiveIntensity={1.4} />
              </mesh>
              <mesh position={[0, 1.85, 0]}>
                <octahedronGeometry args={[0.22, 0]} />
                <meshStandardMaterial color="#ff9a3c" emissive="#ff9a3c" emissiveIntensity={1.2} metalness={0.4} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      <Sparkles count={theme.dustCount} scale={[55, 22, 55]} position={[0, 6, 0]} size={2.2} speed={0.22} opacity={0.5} color={theme.dust} />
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
