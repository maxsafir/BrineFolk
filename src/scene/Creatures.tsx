import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, type Group, type Mesh } from 'three'
import { creatureGeometry } from '../creature/build'
import type { Design } from '../creature/design'
import { creatureMaterial } from '../creature/material'
import { getGame } from '../game/store'
import { giantsFor } from '../sim/layers'
import { getSim, type Cell } from '../sim/sim'
import { Coats } from './Partners'

export function CellView({ cell }: { cell: Cell }) {
  const group = useRef<Group>(null)
  const halo = useRef<Mesh>(null)
  const { design } = cell
  const material = useMemo(() => creatureMaterial(design), [design])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (!group.current) return
    const roll = (1 - cell.up) * (Math.PI / 2)
    group.current.visible = !cell.dead
    group.current.position.set(cell.x, cell.y, 0)
    group.current.rotation.set(0, 0, cell.heading)
    group.current.children[0].rotation.x = roll
    // A small stretch when it surges or gets hit.
    const stretch = 1 + Math.min(0.14, cell.speed * 0.012) - cell.hurt * 0.12
    group.current.scale.set(cell.scale * stretch, cell.scale / Math.sqrt(stretch), cell.scale / Math.sqrt(stretch))
    const swim = Math.min(1, cell.speed / 4)
    material.uniforms.uSwim.value += (swim - material.uniforms.uSwim.value) * Math.min(1, delta * 6)
    material.uniforms.uHurt.value = cell.hurt
    const { time } = getSim()
    material.uniforms.uVenom.value = time < cell.venomUntil ? 1 : 0
    material.uniforms.uShock.value = time < cell.stunUntil ? 1 : 0
    if (halo.current) halo.current.scale.setScalar(1.9 + 0.12 * Math.sin(time * 4))
  })

  return (
    <group ref={group}>
      <mesh geometry={creatureGeometry(design)} material={material}>
        {cell.habit === 'player' && <Coats partners={getGame().partners} body={design.body} />}
      </mesh>
      {cell.elite && (
        <mesh ref={halo} position={[0, 0, -0.6]}>
          <ringGeometry args={[0.9, 1, 48]} />
          <meshBasicMaterial color="#ffd977" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

function Giant({ design, index }: { design: Design; index: number }) {
  const group = useRef<Group>(null)
  const material = useMemo(() => {
    const m = creatureMaterial(design)
    m.uniforms.uHaze.value = 0.46 + index * 0.08
    return m
  }, [design, index])
  useEffect(() => () => material.dispose(), [material])
  const z = -7 - index * 4

  useFrame(({ clock, camera }) => {
    if (!group.current) return
    const t = clock.elapsedTime
    const span = 34 + index * 9
    const way = index % 2 ? -1 : 1
    // Drifts across and wraps around, trailing the camera for depth.
    const raw = way * t * (0.55 + index * 0.12) + index * 17 - camera.position.x * 0.5
    const x = ((((raw + span / 2) % span) + span) % span) - span / 2
    const rise = getSim().rising
    group.current.position.set(camera.position.x + x, camera.position.y * 0.9 + [3.2, -4, 5.5, -2][index] + Math.sin(t * 0.2 + index) * 1.2, z)
    group.current.rotation.set(0, way > 0 ? 0 : Math.PI, Math.sin(t * 0.3 + index) * 0.12)
    group.current.scale.setScalar((2.1 + index * 0.55) * (1 - 0.5 * Math.sin(rise * Math.PI)))
  })
  return (
    <group ref={group}>
      <mesh geometry={creatureGeometry(design)} material={material} />
    </group>
  )
}

export function Giants() {
  const { layer } = getGame()
  const giants = useMemo(() => giantsFor(layer), [layer])
  return giants.map(({ design }, i) => <Giant key={i} design={design} index={i} />)
}
