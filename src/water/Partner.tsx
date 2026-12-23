import { RigidBody } from '@react-three/rapier'
import { joinPartner, useProgress } from '../game/store'

/** A light-feeding cell. Touching it takes it in as a living partner. */
export function Partner() {
  const { hasPartner } = useProgress()
  if (hasPartner) return null

  return (
    <RigidBody type="fixed" colliders="ball" sensor position={[13, 4, -19]} onIntersectionEnter={joinPartner}>
      <mesh>
        <sphereGeometry args={[0.7, 24, 16]} />
        <meshStandardMaterial color="#6fd08c" emissive="#2f9e5b" emissiveIntensity={0.9} />
      </mesh>
    </RigidBody>
  )
}
