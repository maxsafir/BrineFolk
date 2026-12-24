import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3, type Group } from 'three'
import { creatureGeometry } from '../creature/build'
import type { Design } from '../creature/design'
import { heirDesign, heirGeometry } from '../creature/heir'
import { creatureMaterial, inkOf, paddle } from '../creature/material'
import { Mesher, SLOT } from '../creature/mesher'
import { play } from '../game/audio'
import { getGame } from '../game/store'
import { giftsOf } from '../ui/lifeView'
import { Specks } from './Bits'
import { stage } from './stage'

/** Seconds at which each part of a story scene begins. The words follow the same clock. */
export const INTRO = { sink: 4, land: 8.6, crack: 11.2, out: 12.6 }
export const FINALE = { parade: 5, heir: 14, end: 20 }

const ease = (t: number) => t * t * (3 - 2 * t)
const between = (t: number, a: number, b: number) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))))

/** Half a shell with a jagged edge. */
function shell(side: number) {
  const m = new Mesher()
  const at = (u: number, w: number) => {
    const rim = Math.PI / 2 + Math.abs(((w * 9) % 1) - 0.5) * 0.35 * side
    const a = u * rim
    return new Vector3(Math.sin(a) * Math.cos(w * Math.PI * 2), Math.cos(a) * side, Math.sin(a) * Math.sin(w * Math.PI * 2)).multiplyScalar(0.95)
  }
  return m.grid(14, 72, at, SLOT.body, { normal: (u, w) => at(u, w).normalize() }).build()
}

function Model({ design, geometry }: { design: Design; geometry?: ReturnType<typeof heirGeometry> }) {
  const material = useMemo(() => creatureMaterial(design), [design])
  useEffect(() => () => material.dispose(), [material])
  useFrame((_, delta) => {
    material.uniforms.uSwim.value = 0.3
    paddle(material, delta)
  })
  const shape = geometry ?? creatureGeometry(design)
  return (
    <>
      <mesh geometry={shape} material={material} frustumCulled={false} />
      <mesh geometry={shape} material={inkOf(material)} frustumCulled={false} />
    </>
  )
}

function useStill(z: number) {
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 0, z)
    camera.rotation.set(0, 0, 0)
    return () => {
      stage.layer = null
      stage.rush = 0
      stage.skip = false
    }
  }, [camera, z])
}

/** A sleeping cell sinks from the light to the sea floor, and wakes up. */
export function IntroScene() {
  useStill(9)
  const time = useRef(0)
  const said = useRef(0)
  const cyst = useRef<Group>(null)
  const top = useRef<Group>(null)
  const bottom = useRef<Group>(null)
  const inside = useRef<Group>(null)
  const { design } = getGame()
  const halves = useMemo(() => [shell(1), shell(-1)], [])
  const husk = useMemo(() => {
    const material = creatureMaterial({ ...design, paint: { ...design.paint, base: '#b98a5a', second: '#7c5233', belly: '#8c6242', pattern: 5, clear: 0 }, body: { ...design.body, skin: 4 } })
    material.uniforms.uInside.value = [-1, -1, -1, -1]
    return material
  }, [design])
  useEffect(() => () => {
    halves.forEach((g) => g.dispose())
    husk.dispose()
  }, [halves, husk])

  useFrame((_, delta) => {
    if (stage.skip) time.current = Math.max(time.current, INTRO.crack + 0.6)
    const t = (time.current += Math.min(delta, 1))
    stage.layer = t < INTRO.sink - 0.8 ? 4 : t < 5.2 ? 3 : t < 6.6 ? 2 : t < 7.8 ? 1 : 0
    stage.rush = t < INTRO.land ? -0.9 * between(t, 0, 2.5) : -0.9 * (1 - between(t, INTRO.land, INTRO.land + 1.4))
    if (!cyst.current || !top.current || !bottom.current || !inside.current) return
    const crack = between(t, INTRO.crack, INTRO.out)
    const open = between(t, INTRO.out, INTRO.out + 1.1)
    const shiver = Math.sin(t * 46) * 0.05 * (t > INTRO.land + 1.6 ? 1 : 0) * (0.3 + crack) * (1 - open)
    const near = 0.16 + 0.84 * between(t, 1, INTRO.land)
    cyst.current.scale.setScalar(near)
    cyst.current.position.set(Math.sin(t * 0.9) * 0.9 * (1 - between(t, 6, INTRO.land + 1)), 1.6 - 1.7 * between(t, 0, INTRO.land + 1), 0)
    cyst.current.rotation.set(0.25, t < INTRO.land ? t * 0.5 : INTRO.land * 0.5, Math.sin(t * 0.7) * 0.4 * (1 - between(t, 8, 10)) + shiver)
    top.current.position.y = crack * 0.06 + open * 2.4
    top.current.rotation.z = open * 1.5
    top.current.position.x = open * 1.2
    bottom.current.position.y = -open * 1.9
    bottom.current.position.x = -open * 0.7
    top.current.scale.setScalar(1 - open * 0.55)
    bottom.current.scale.setScalar(1 - open * 0.55)
    inside.current.scale.setScalar(0.35 + open * 0.75 + Math.sin(open * Math.PI) * 0.18)
    inside.current.visible = t > INTRO.crack
    inside.current.rotation.set(0.1, -INTRO.land * 0.5 - 0.35 + open * 0.1, 0)
    if (said.current === 0 && t > INTRO.crack) { play('bite'); said.current = 1 }
    if (said.current === 1 && t > INTRO.out) { play('rise'); said.current = 2 }
  })
  return (
    <>
      <Specks />
      <group ref={cyst}>
        {[top, bottom].map((ref, i) => (
          <group key={i} ref={ref}>
            <mesh geometry={halves[i]} material={husk} />
            <mesh geometry={halves[i]} material={inkOf(husk)} />
          </group>
        ))}
        <group ref={inside}><Model design={design} /></group>
      </group>
    </>
  )
}

/** Every body the kind ever wore swims past, and then the one that might come next. */
export function FinaleScene() {
  useStill(11)
  const time = useRef(0)
  const line = useRef<Group>(null)
  const hero = useRef<Group>(null)
  const next = useRef<Group>(null)
  const game = useMemo(getGame, [])
  const bodies = useMemo(() => [...new Set(game.portraits)], [game])
  const heir = useMemo(() => {
    const gifts = giftsOf(game)
    const design = heirDesign(game.design, gifts)
    return { design, geometry: heirGeometry(design, gifts) }
  }, [game])
  useEffect(() => () => heir.geometry.dispose(), [heir])

  useFrame(({ size }, delta) => {
    const t = (time.current += Math.min(delta, 1))
    const wide = 8 * (size.width / size.height)
    stage.layer = 4
    stage.rush = 0.7 * (1 - between(t, 1, FINALE.parade))
    if (!line.current || !hero.current || !next.current) return
    const up = between(t, 0, 3.4)
    const away = between(t, FINALE.parade - 1, FINALE.parade + 0.8)
    hero.current.position.set(away * wide * 0.9, -6 + up * 6 + Math.sin(t * 1.4) * 0.15, 0)
    hero.current.rotation.set(0.1, -0.3, (1 - up) * 1.2 * (1 - away))
    line.current.children.forEach((child, i) => {
      const x = -wide * 0.7 - i * 3.6 + (t - FINALE.parade) * ((wide * 1.4 + bodies.length * 3.6) / (FINALE.heir - FINALE.parade + 0.5))
      child.position.set(x, Math.sin(t * 1.6 + i) * 0.25 - 0.2, 0)
      child.rotation.set(0.12, -0.3, Math.sin(t * 1.3 + i * 2) * 0.09)
      child.scale.setScalar(0.62 + i * 0.13)
    })
    const come = between(t, FINALE.heir, FINALE.heir + 1.8)
    next.current.visible = come > 0
    next.current.position.set(-wide * (1 - come), -0.3 + Math.abs(Math.sin(t * 5)) * 0.08 * (1 - come), 0)
    next.current.rotation.set(0.12, -0.5 + Math.sin(t * 0.5) * 0.25, 0)
  })
  return (
    <>
      <Specks />
      <group ref={hero}><Model design={game.design} /></group>
      <group ref={line}>{bodies.map((design, i) => <group key={i}><Model design={design} /></group>)}</group>
      <group ref={next}><Model design={heir.design} geometry={heir.geometry} /></group>
    </>
  )
}
