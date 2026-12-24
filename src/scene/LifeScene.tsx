import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3, type Group } from 'three'
import { heirDesign, heirGeometry } from '../creature/heir'
import { creatureMaterial, inkOf, paddle } from '../creature/material'
import { centerAt, radiusAt, xAt } from '../creature/surface'
import { AXES } from '../game/legacy'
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
  const { geometry, material, heir } = useMemo(() => {
    const parsed = JSON.parse(key) as typeof gifts
    const heir = heirDesign(design, parsed)
    const skin = creatureMaterial(heir)
    skin.uniforms.uInside.value = [-1, -1, -1, -1]
    return { geometry: heirGeometry(heir, parsed), material: skin, heir }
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

  const family: number[][] = gifts.bond.side === 2 ? [[-2.5, -0.75, -1.6, 0.5], [-1.15, -1.2, 1.3, 0.27]] : gifts.bond.side === 1 ? [[-2.6, -0.8, -1.8, 0.45]] : []
  const spot = useMemo(() => new Vector3(), [])

  useFrame(({ clock }, delta) => {
    if (!table.current) return
    const high = 2 * 11 * Math.tan((20 / 180) * Math.PI)
    const wide = (high * size.width) / size.height
    pop.current += (1 - pop.current) * Math.min(1, delta * 7)
    table.current.position.set(wide * 0.145, high * 0.1, 0)
    table.current.rotation.set(0.14, -0.55 + Math.sin(clock.elapsedTime * 0.35) * 0.45, 0)
    table.current.scale.setScalar(Math.min(0.98, wide * 0.074) * pop.current)
    material.uniforms.uSwim.value = 0.1
    paddle(material, delta)
    // Run a pen line from each gift to the part of the body it belongs to.
    const { body } = heir
    table.current.updateMatrixWorld()
    for (const axis of AXES) {
      const label = document.querySelector<HTMLElement>(`[data-call=${axis}]`)
      const lines = document.querySelectorAll<SVGPathElement>(`[data-line=${axis}]`)
      if (!label || !lines.length) continue
      if (axis === 'diet') spot.set(xAt(body, 1) + 0.25, centerAt(body, 1), 0)
      else if (axis === 'temper') spot.set(xAt(body, 0.45), centerAt(body, 0.45) + radiusAt(body, 0.45), 0)
      else if (axis === 'motion') spot.set(xAt(body, 0.6), -0.85, 0.6)
      else if (family.length) spot.set(family[0][0], family[0][1] + 0.2, family[0][2])
      else spot.set(xAt(body, 0.04), centerAt(body, 0.04), 0)
      table.current.localToWorld(spot).project(camera)
      const x = ((spot.x + 1) / 2) * size.width
      const y = ((1 - spot.y) / 2) * size.height
      const box = label.getBoundingClientRect()
      const left = box.left + box.width / 2 < x
      const fromX = left ? box.right + 6 : box.left - 6
      const fromY = box.top + box.height * (axis === 'motion' || axis === 'bond' ? 0.3 : 0.5)
      const d = `M${fromX} ${fromY}Q${(fromX * 2 + x) / 3} ${y} ${x} ${y}`
      lines.forEach((line) => line.setAttribute('d', d))
    }
  })

  return (
    <>
      <Specks />
      <group ref={table}>
        <mesh geometry={geometry} material={material} frustumCulled={false} />
        <mesh geometry={geometry} material={inkOf(material)} frustumCulled={false} />
        {family.map(([x, y, z, scale]) => (
          <group key={x} position={[x, y, z]} scale={scale}>
            <mesh geometry={geometry} material={material} frustumCulled={false} />
            <mesh geometry={geometry} material={inkOf(material)} frustumCulled={false} />
          </group>
        ))}
      </group>
    </>
  )
}
