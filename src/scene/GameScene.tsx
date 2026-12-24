import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils, Vector3 } from 'three'
import { getSettings } from '../game/settings'
import { getGame, setGame, useGame } from '../game/store'
import { CAMERA, getSim } from '../sim/sim'
import { Food, GeneView, PodView, Pops, RockView, Specks } from './Bits'
import { Foreground } from './Backdrop'
import { CellView, Giants, PasserView } from './Creatures'
import { GuestView } from './Partners'
import { Wordmark } from './Wordmark'
import { WondersView } from './WondersView'

const MOVES: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

export function GameScene() {
  const { camera, gl } = useThree()
  const [, redraw] = useState(0)
  // Partners show on the body as soon as they move in.
  const { mode } = useGame()
  const input = useMemo(() => ({ keys: new Set<string>(), pointer: null as null | { x: number; y: number } }), [])
  const spot = useMemo(() => new Vector3(), [])
  const clock = useRef(0)

  useEffect(() => {
    const sim = getSim()
    if (sim.player.design !== getGame().design) {
      const old = sim.player.design
      sim.reshape(getGame().design)
      if (getGame().mode === 'play') sim.divide(old)
    }
    camera.rotation.set(0, 0, 0)
    camera.position.set(sim.player.x, sim.player.y, CAMERA)

    const canvas = gl.domElement
    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      input.pointer = { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 }
    }
    const press = (e: PointerEvent) => {
      move(e)
      if (getGame().mode !== 'play') return
      if (e.button === 2) getSim().puff()
      else getSim().dash()
    }
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (getGame().mode === 'log') return setGame({ mode: 'play' })
        if (getGame().mode === 'play' && !getGame().offer) {
          e.stopImmediatePropagation()
          return setGame({ mode: 'pause' })
        }
      }
      if (getGame().mode !== 'play' || getGame().offer) return
      if (e.code in MOVES) {
        input.keys.add(e.code)
        input.pointer = null
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        getSim().dash()
      }
      if (e.code === 'KeyQ') getSim().puff()
      if (e.code === 'KeyF' && !e.repeat) getSim().calls.call(getSim())
      if (e.code === 'KeyE') setGame({ mode: 'edit' })
      if (e.code === 'KeyL') setGame({ mode: 'life' })
    }
    const up = (e: KeyboardEvent) => input.keys.delete(e.code)
    const clear = () => input.keys.clear()
    // Looking away stops the water.
    const away = () => document.hidden && getGame().mode === 'play' && !getGame().offer && setGame({ mode: 'pause' })
    document.addEventListener('visibilitychange', away)
    window.addEventListener('pointermove', move)
    const calm = (e: Event) => e.preventDefault()
    canvas.addEventListener('contextmenu', calm)
    canvas.addEventListener('pointerdown', press)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('pointermove', move)
      canvas.removeEventListener('contextmenu', calm)
      document.removeEventListener('visibilitychange', away)
      canvas.removeEventListener('pointerdown', press)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [camera, gl, input])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1)
    const sim = getSim()
    const { player, steer } = sim
    const { mode } = getGame()
    if (mode === 'log' || mode === 'pause' || getGame().offer) return

    if (mode !== 'play') {
      // On the title and ending screens the cell wanders by itself.
      steer.x = Math.cos(sim.time * 0.35) * 0.45
      steer.y = Math.sin(sim.time * 0.5) * 0.3
    } else if (input.keys.size) {
      steer.x = steer.y = 0
      for (const key of input.keys) {
        steer.x += MOVES[key][0]
        steer.y += MOVES[key][1]
      }
    } else if (input.pointer) {
      spot.set(input.pointer.x, input.pointer.y, 0.5).unproject(camera).sub(camera.position)
      spot.multiplyScalar(-camera.position.z / spot.z).add(camera.position)
      const from = sim.seen(player)
      const dx = spot.x - from.x
      const dy = spot.y - from.y
      const d = Math.hypot(dx, dy)
      const strength = MathUtils.smoothstep(d, 0.35, 2)
      steer.x = d ? (dx / d) * strength : 0
      steer.y = d ? (dy / d) * strength : 0
    } else steer.x = steer.y = 0

    const before = sim.version
    sim.advance(delta)
    if (mode === 'play') {
      clock.current += delta
      if (clock.current > 2) {
        setGame({ seconds: getGame().seconds + clock.current })
        clock.current = 0
      }
    }
    if (sim.version !== before) redraw(sim.version)

    const ease = 1 - Math.exp(-5 * delta)
    const place = sim.seen(player)
    camera.position.x += (place.x - camera.position.x) * ease
    camera.position.y += (place.y - camera.position.y) * ease
    // A short shake when hits land.
    const jolt = getSettings().shake ? sim.shake ** 2 * 0.22 : 0
    camera.position.x += Math.sin(sim.time * 71) * jolt
    camera.position.y += Math.cos(sim.time * 83) * jolt
    // It leans in on impacts, and swells with each spurt.
    const back = CAMERA - Math.sin(sim.rising * Math.PI) * 3.6 - Math.sin(sim.spurting * Math.PI) * 2.4 - (getSettings().shake ? sim.kick * 0.7 : 0) + (mode === 'title' ? 2.3 : 0)
    camera.position.z += (back - camera.position.z) * ease
    // Runs before everything that draws, so that the camera and the creatures always show the same moment.
  }, -1)

  const sim = getSim()
  return (
    <>
      <Giants />
      <Specks />
      {sim.rocks.map((rock) => <RockView key={rock.id} rock={rock} />)}
      <Food />
      <PasserView />
      {sim.cells.map((cell) => <CellView key={cell.id} cell={cell} />)}
      {sim.pods.map((pod) => <PodView key={pod.id} pod={pod} />)}
      {sim.genes.map((gene) => <GeneView key={gene.id} gene={gene} />)}
      <WondersView />
      <GuestView />
      <Pops />
      {mode !== 'title' && <Foreground />}
      {mode === 'title' && <Wordmark />}
    </>
  )
}
