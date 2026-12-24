import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3, type Group } from 'three'
import { creatureGeometry } from '../creature/build'
import type { Design } from '../creature/design'
import { creatureMaterial, inkOf, paddle } from '../creature/material'
import { getSettings } from '../game/settings'
import { getGame } from '../game/store'
import { giantsFor } from '../sim/layers'
import { getSim, type Cell } from '../sim/sim'
import { Coats } from './Partners'

export function CellView({ cell }: { cell: Cell }) {
  const group = useRef<Group>(null)
  const { design } = cell
  const look = useMemo(() => new Vector3(), [])
  const material = useMemo(() => creatureMaterial(design), [design])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (!group.current) return
    const roll = (1 - cell.up) * (Math.PI / 2)
    group.current.visible = !cell.dead
    const place = getSim().seen(cell)
    group.current.position.set(place.x, place.y, 0)
    group.current.rotation.set(0, 0, place.heading)
    group.current.children[0].rotation.x = roll
    // A small stretch when it surges or gets hit.
    const stretch = 1 + Math.min(0.14, cell.speed * 0.012) - cell.hurt * 0.12
    group.current.scale.set(cell.scale * stretch, cell.scale / Math.sqrt(stretch), cell.scale / Math.sqrt(stretch))
    const swim = Math.min(1, cell.speed / 4)
    material.uniforms.uSwim.value += (swim - material.uniforms.uSwim.value) * Math.min(1, delta * 6)
    paddle(material, delta)
    material.uniforms.uHurt.value = cell.hurt
    const { time, player, steer, food } = getSim()
    // Eyes follow whatever matters most right now.
    let to: { x: number; y: number } | null | undefined = cell.focus
    if (cell.habit === 'player') to = cell.hurt > 0.3 ? null : { x: cell.x + steer.x * 3, y: cell.y + steer.y * 3 }
    else if (getSim().calls.duet?.cell === cell || (!to && Math.hypot(player.x - cell.x, player.y - cell.y) < 3.4)) to = player
    else if (!to) to = food.find((f) => Math.abs(f.x - cell.x) < 2 && Math.abs(f.y - cell.y) < 2)
    if (to) {
      const a = Math.atan2(to.y - cell.y, to.x - cell.x) - cell.heading
      look.set(Math.cos(a), Math.sin(a) * Math.sign(cell.up || 1), 0.25)
    } else look.set(0.8, 0, 0.5)
    if (time < cell.stunUntil) look.set(Math.cos(time * 9), Math.sin(time * 9), 0.4)
    material.uniforms.uLook.value.lerp(look, Math.min(1, delta * 9))
    const calling = getSim().calls.duet?.cell === cell
    const mood = cell.hurt > 0.3 || cell.mood === 'flee' ? -1 : calling ? -0.45 : cell.elite || cell.mood === 'chase' ? (cell.habit === 'ally' ? 0.4 : 0.9) : cell.habit === 'player' && getSim().dashing > 0 ? 0.8 : cell.habit === 'hunter' ? 0.35 : 0
    material.uniforms.uMood.value += (mood - material.uniforms.uMood.value) * Math.min(1, delta * 10)
    material.uniforms.uGulp.value = Math.min(1, (time - cell.gulpAt) / 0.75)
    // Right after a split, both halves wobble into shape.
    const age = time - cell.bornAt
    if (age < 1.6) {
      const wobble = Math.sin(age * 13) * 0.24 * (1 - age / 1.6)
      group.current.scale.x *= 1 + wobble
      group.current.scale.y *= 1 - wobble
    }
    // Anything about to strike shivers and warms in color.
    if (cell.tell > 0.8) group.current.position.x += Math.sin(time * 70) * 0.06
    material.uniforms.uTell.value = cell.tell
    if (cell.elite) {
      material.uniforms.uHaze.value = cell.fade
      if (cell.shut) group.current.scale.multiplyScalar(0.86)
      material.uniforms.uShut.value += (Number(cell.shut) - material.uniforms.uShut.value) * Math.min(1, delta * 8)
    }
    material.uniforms.uVenom.value = time < cell.venomUntil ? 1 : 0
    material.uniforms.uShock.value = time < cell.stunUntil ? (getSettings().still ? 0.5 : 1) : 0
  })

  return (
    <group ref={group}>
      <mesh geometry={creatureGeometry(design)} material={material}>
        <mesh geometry={creatureGeometry(design)} material={inkOf(material)} />
        {cell.habit === 'player' && <Coats partners={getGame().partners} body={design.body} />}
      </mesh>
    </group>
  )
}

function Giant({ design, index }: { design: Design; index: number }) {
  const group = useRef<Group>(null)
  const material = useMemo(() => {
    const m = creatureMaterial(design)
    m.uniforms.uHaze.value = 0.6 + index * 0.08
    return m
  }, [design, index])
  useEffect(() => () => material.dispose(), [material])
  const z = -10 - index * 4

  useFrame(({ clock, camera }, delta) => {
    if (!group.current) return
    paddle(material, delta)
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
      <mesh geometry={creatureGeometry(design)} material={inkOf(material)} />
    </group>
  )
}

export function Giants() {
  const { layer } = getGame()
  const giants = useMemo(() => giantsFor(layer), [layer])
  return giants.map(({ design }, i) => <Giant key={i} design={design} index={i} />)
}

/** The huge one that swims through while you hide. */
export function PasserView() {
  const group = useRef<Group>(null)
  const { layer } = getGame()
  const { design } = giantsFor(layer)[2]
  const material = useMemo(() => {
    const m = creatureMaterial(design)
    m.uniforms.uMood.value = 0.35
    m.uniforms.uSwim.value = 0.9
    return m
  }, [design])
  useEffect(() => () => material.dispose(), [material])
  useFrame((_, delta) => {
    const { passer } = getSim().tides
    if (!group.current) return
    group.current.visible = !!passer
    if (!passer) return
    const place = getSim().seen(passer)
    paddle(material, delta)
    group.current.position.set(place.x, place.y, -5)
    // Its eye finds you.
    material.uniforms.uLook.value.set(0, -0.8, 2 * passer.dir)
    group.current.rotation.set(0, passer.dir > 0 ? 0 : Math.PI, Math.sin(getSim().time * 5) * 0.05)
    // Flattened, so that you always stay in front of it.
    group.current.scale.set(6.4, 6.4, 2)
  })
  return (
    <group ref={group} visible={false}>
      <mesh geometry={creatureGeometry(design)} material={material} frustumCulled={false} />
      <mesh geometry={creatureGeometry(design)} material={inkOf(material)} frustumCulled={false} />
    </group>
  )
}
