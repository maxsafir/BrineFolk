import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Vector3, type Group } from 'three'
import { cell, isPaused, takeBite } from '../game/store'

const NOTICE_DISTANCE = 9
const BITE_DISTANCE = 1.9
const CHASE_SPEED = 2.6
const PATROL_SPEED = 1.2
const REST_SECONDS = 5

/** A larger cell that chases when it comes near, bites once, then backs off for a while. */
export function Hunter({ home }: { home: [number, number, number] }) {
  const model = useRef<Group>(null)
  const clock = useRef(0)
  const restUntil = useRef(0)
  const target = useMemo(() => new Vector3(), [])

  useFrame((_, rawDelta) => {
    if (!model.current || isPaused()) return
    const delta = Math.min(rawDelta, 0.1)
    clock.current += delta
    const now = clock.current
    const position = model.current.position
    const distance = position.distanceTo(cell.position)
    const chasing = now >= restUntil.current && distance < NOTICE_DISTANCE

    if (chasing && distance < BITE_DISTANCE) {
      takeBite()
      restUntil.current = now + REST_SECONDS
    }
    if (chasing) target.copy(cell.position)
    else target.set(home[0] + Math.cos(now * 0.3) * 4, home[1], home[2] + Math.sin(now * 0.3) * 4)

    const step = (chasing ? CHASE_SPEED : PATROL_SPEED) * delta
    const gap = position.distanceTo(target)
    if (gap > step) position.lerp(target, step / gap)
    model.current.scale.setScalar(1 + Math.sin(now * 3) * 0.04)
  })

  return (
    <group ref={model} position={home}>
      <mesh>
        <icosahedronGeometry args={[1.3, 3]} />
        <meshStandardMaterial color="#8f3f6b" transparent opacity={0.6} roughness={0.3} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.45, 16, 12]} />
        <meshStandardMaterial color="#3a1430" />
      </mesh>
    </group>
  )
}
