import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { MathUtils, Object3D, Vector3, type InstancedMesh } from 'three'
import { cell, eatMeal, isPaused } from '../game/store'

const CLUSTERS = [
  [0, 0, -8],
  [13, 3, -14],
  [-15, -2, -6],
  [6, -4, 14],
  [-9, 5, 17],
] as const
const PER_CLUSTER = 10
const SPREAD = 2.6
const REACH = 1
const REGROW_SECONDS = 14
const MEMORY_SECONDS = 0.8
const TREND_GAIN = 4

/** Food motes. They also give off the scent that the cell compares over time. */
export function Motes() {
  const mesh = useRef<InstancedMesh>(null)
  const memory = useRef<number | null>(null)
  const clock = useRef(0)
  const helper = useMemo(() => new Object3D(), [])
  const motes = useMemo(
    () =>
      CLUSTERS.flatMap(([x, y, z]) =>
        Array.from({ length: PER_CLUSTER }, () => ({
          position: new Vector3(
            x + MathUtils.randFloatSpread(SPREAD * 2),
            y + MathUtils.randFloatSpread(SPREAD),
            z + MathUtils.randFloatSpread(SPREAD * 2),
          ),
          regrowAt: 0,
        })),
      ),
    [],
  )

  useFrame((_, rawDelta) => {
    if (!mesh.current || isPaused()) return
    const delta = Math.min(rawDelta, 0.1)
    clock.current += delta
    const now = clock.current
    let scent = 0

    motes.forEach((mote, i) => {
      if (now >= mote.regrowAt) {
        const distance = mote.position.distanceTo(cell.position)
        if (distance < REACH * cell.traits.reach) {
          mote.regrowAt = now + REGROW_SECONDS
          eatMeal()
        } else {
          scent += 1 / (1 + distance * distance)
        }
      }
      helper.position.copy(mote.position)
      helper.position.y += Math.sin(now + i) * 0.1
      helper.scale.setScalar(now >= mote.regrowAt ? 1 : 0)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true

    // Like a bacterium, compare the scent now with a short, fading memory of it.
    memory.current ??= scent
    const change = (scent - memory.current) / Math.max(memory.current, 1e-4)
    cell.scentTrend = MathUtils.clamp(change * TREND_GAIN * cell.traits.scent, -1, 1)
    memory.current += (scent - memory.current) * (1 - Math.exp(-delta / MEMORY_SECONDS))
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, motes.length]} frustumCulled={false}>
      <tetrahedronGeometry args={[0.16]} />
      <meshStandardMaterial color="#f7dc7a" emissive="#c98d1e" emissiveIntensity={0.8} flatShading />
    </instancedMesh>
  )
}
