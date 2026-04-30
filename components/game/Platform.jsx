'use client'
export default function Platform({ pos, size, color }) {
  return (
    <mesh position={pos} receiveShadow castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  )
}
