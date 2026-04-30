'use client'
export default function BrokenShip() {
  return (
    <group position={[0, 0.5, 0]}>
      {/* Hull */}
      <mesh position={[0, 1.2, 0]} rotation={[0, 0, 0.25]} castShadow>
        <cylinderGeometry args={[0.9, 1.4, 3.5, 12]} />
        <meshStandardMaterial color="#8a8a95" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Cockpit */}
      <mesh position={[0.3, 2.7, 0]} rotation={[0, 0, 0.25]} castShadow>
        <sphereGeometry args={[0.7, 16, 16]} />
        <meshStandardMaterial color="#3399cc" metalness={0.6} roughness={0.2} emissive="#114466" emissiveIntensity={0.3} />
      </mesh>
      {/* Wing pieces */}
      <mesh position={[-1.8, 0.8, 0]} rotation={[0, 0, -0.4]} castShadow>
        <boxGeometry args={[1.5, 0.2, 1]} />
        <meshStandardMaterial color="#6a6a75" metalness={0.5} />
      </mesh>
      <mesh position={[1.7, 1.0, 0.5]} rotation={[0.4, 0.2, 0.6]} castShadow>
        <boxGeometry args={[1.4, 0.2, 0.9]} />
        <meshStandardMaterial color="#6a6a75" metalness={0.5} />
      </mesh>
      {/* Smoke debris */}
      <mesh position={[-0.6, 0.4, 0.7]} castShadow>
        <dodecahedronGeometry args={[0.4]} />
        <meshStandardMaterial color="#444" roughness={1} />
      </mesh>
      <mesh position={[0.8, 0.3, -0.6]} castShadow>
        <dodecahedronGeometry args={[0.5]} />
        <meshStandardMaterial color="#3a3a3a" roughness={1} />
      </mesh>
      <pointLight position={[0.3, 2.5, 0]} color="#66ccff" intensity={1.2} distance={6} />
    </group>
  )
}
