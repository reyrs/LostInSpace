'use client'
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { stoneTex, threeTexture } from '@/lib/textures'

// A platform is a rock island: textured top slab, tapered rock underside,
// and small physical edge lights on the larger islands.
export default function Platform({ pos, size, color, theme = 'crash_site' }) {
  const seed = useMemo(() => {
    let h = 0
    const s = `${pos[0]}-${pos[2]}-${theme}`
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
    return (h % 8) + 1
  }, [pos, theme])
  const topMap = useMemo(() => threeTexture(stoneTex(seed)), [seed])
  const underMap = useMemo(() => threeTexture(stoneTex(seed + 20)), [seed])

  const [w, h, d] = size
  const underH = Math.min(3.4, 1.5 + (w + d) * 0.09)
  const underTopR = Math.min(w, d) * 0.42
  const isLarge = w >= 5 || d >= 5

  return (
    <group position={pos}>
      <RoundedBox args={[w, h, d]} radius={0.07} smoothness={3} receiveShadow castShadow>
        <meshStandardMaterial
          map={topMap || undefined}
          bumpMap={topMap || undefined}
          bumpScale={0.3}
          color={color}
          roughness={0.96}
          metalness={0.02}
        />
      </RoundedBox>
      {/* Tapered rock underside */}
      <mesh position={[0, -(h / 2 + underH / 2 - 0.06), 0]} castShadow receiveShadow>
        <cylinderGeometry args={[underTopR, 0.16, underH, 7]} />
        <meshStandardMaterial
          map={underMap || undefined}
          color="#5d564b"
          roughness={1}
          metalness={0}
          flatShading
        />
      </mesh>
      {/* Underside tip rock */}
      <mesh position={[0.3, -(h / 2 + underH + 0.15), 0.15]} rotation={[0.4, 0.8, 0.2]} castShadow>
        <dodecahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial map={underMap || undefined} color="#3d382f" roughness={1} flatShading />
      </mesh>
      {/* Amber edge marker lights on larger islands */}
      {isLarge && (
        <>
          <mesh position={[w / 2 - 0.5, h / 2 - 0.12, d / 2 + 0.02]}>
            <boxGeometry args={[0.34, 0.08, 0.04]} />
            <meshStandardMaterial color="#2a1c0c" emissive="#ff9a3c" emissiveIntensity={2.2} />
          </mesh>
          <mesh position={[-w / 2 + 0.5, h / 2 - 0.12, d / 2 + 0.02]}>
            <boxGeometry args={[0.34, 0.08, 0.04]} />
            <meshStandardMaterial color="#2a1c0c" emissive="#ff9a3c" emissiveIntensity={2.2} />
          </mesh>
        </>
      )}
    </group>
  )
}
