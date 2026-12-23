import { RigidBody } from '@react-three/rapier'

const GRAINS: [x: number, y: number, z: number, size: number][] = [
  [-5, -1, -13, 2.4],
  [6, 1, -7, 1.6],
  [-8, 3, 4, 2],
  [9, -3, 5, 2.8],
  [1, -5, -20, 3.4],
  [18, 1, -10, 2.2],
]

/** Background, haze and light. Must be a direct child of the scene, and stays on in the builder. */
export function Atmosphere() {
  return (
    <>
      <color attach="background" args={['#1c2740']} />
      <fog attach="fog" args={['#1c2740', 8, 34]} />
      <hemisphereLight args={['#a9c6e8', '#6b3f4c', 1.6]} />
      <directionalLight position={[5, 10, 3]} intensity={1.8} color="#ffe0b8" />
    </>
  )
}

/** Mineral grains that the cell has to swim around. */
export function Grains() {
  return (
    <>
      {GRAINS.map(([x, y, z, size]) => (
        <RigidBody key={`${x},${y},${z}`} type="fixed" colliders="hull" position={[x, y, z]} rotation={[x, y, z]}>
          <mesh>
            <dodecahedronGeometry args={[size]} />
            <meshStandardMaterial color="#6a6078" flatShading roughness={0.9} />
          </mesh>
        </RigidBody>
      ))}
    </>
  )
}
