import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { heirDesign, heirGeometry } from '../creature/heir'
import { creatureMaterial } from '../creature/material'
import { useGame } from '../game/store'
import { giftsOf, useLifeView } from '../ui/lifeView'
import { Specks } from './Bits'

/** The imagined descendant, turning slowly beside the life story. */
export function LifeScene() {
  const game = useGame()
  const { trial } = useLifeView()
  const { camera, size } = useThree()
  const table = useRef<Group>(null)
  const pop = useRef(1)
  const turns = trial && !game.turns.includes(trial) ? [...game.turns, trial] : game.turns
  const gifts = giftsOf({ ...game, turns })
  const key = JSON.stringify(gifts)
  const { design } = game

  // The gifts object is new on every render, so its text decides when to rebuild.
  const { geometry, material } = useMemo(() => {
    const parsed = JSON.parse(key) as typeof gifts
    const heir = heirDesign(design, parsed)
    const skin = creatureMaterial(heir)
    skin.uniforms.uInside.value = [-1, -1, -1, -1]
    return { geometry: heirGeometry(heir, parsed), material: skin }
  }, [design, key])
  useEffect(() => {
    pop.current = 0.88
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  useEffect(() => {
    camera.position.set(0, 0, 11)
    camera.rotation.set(0, 0, 0)
  }, [camera])

  useFrame(({ clock }, delta) => {
    if (!table.current) return
    const high = 2 * 11 * Math.tan((20 / 180) * Math.PI)
    const wide = (high * size.width) / size.height
    pop.current += (1 - pop.current) * Math.min(1, delta * 7)
    table.current.position.set(wide * 0.19, high * 0.155, 0)
    table.current.rotation.set(0.14, -0.55 + Math.sin(clock.elapsedTime * 0.35) * 0.45, 0)
    table.current.scale.setScalar(Math.min(1.08, wide * 0.085) * pop.current)
    material.uniforms.uSwim.value = 0.1
  })

  const family = gifts.bond.side === 2 ? [[-2.5, -0.75, -1.6, 0.5], [2.3, -0.85, -1.8, 0.42]] : gifts.bond.side === 1 ? [[-2.6, -0.8, -1.8, 0.45]] : []
  return (
    <>
      <Specks />
      <group ref={table}>
        <mesh geometry={geometry} material={material} frustumCulled={false} />
        {family.map(([x, y, z, scale]) => (
          <mesh key={x} geometry={geometry} material={material} position={[x, y, z]} scale={scale} frustumCulled={false} />
        ))}
      </group>
    </>
  )
}
