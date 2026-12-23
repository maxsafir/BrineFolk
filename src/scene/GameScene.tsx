import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { MathUtils, Vector3 } from 'three'
import { getGame, setGame } from '../game/store'
import { getSim } from '../sim/sim'
import { Food, GeneView, Pops, RockView, Specks } from './Bits'
import { CellView, Giants } from './Creatures'

const MOVES: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

export function GameScene() {
  const { camera, gl } = useThree()
  const [, redraw] = useState(0)
  const input = useMemo(() => ({ keys: new Set<string>(), pointer: null as null | { x: number; y: number } }), [])
  const spot = useMemo(() => new Vector3(), [])

  useEffect(() => {
    const sim = getSim()
    if (sim.player.design !== getGame().design) sim.reshape(getGame().design)
    camera.rotation.set(0, 0, 0)
    camera.position.set(sim.player.x, sim.player.y, 13.5)

    const canvas = gl.domElement
    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      input.pointer = { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 }
    }
    const press = (e: PointerEvent) => {
      move(e)
      if (getGame().mode === 'play') getSim().dash()
    }
    const down = (e: KeyboardEvent) => {
      if (getGame().mode !== 'play') return
      if (e.code in MOVES) {
        input.keys.add(e.code)
        input.pointer = null
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        getSim().dash()
      }
      if (e.code === 'KeyE') setGame({ mode: 'edit' })
    }
    const up = (e: KeyboardEvent) => input.keys.delete(e.code)
    const clear = () => input.keys.clear()
    window.addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', press)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('pointermove', move)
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
      const dx = spot.x - player.x
      const dy = spot.y - player.y
      const d = Math.hypot(dx, dy)
      const strength = MathUtils.smoothstep(d, 0.35, 2)
      steer.x = d ? (dx / d) * strength : 0
      steer.y = d ? (dy / d) * strength : 0
    } else steer.x = steer.y = 0

    const before = sim.version
    sim.advance(delta)
    if (sim.version !== before) redraw(sim.version)

    const ease = 1 - Math.exp(-5 * delta)
    camera.position.x += (player.x - camera.position.x) * ease
    camera.position.y += (player.y - camera.position.y) * ease
    const back = 13.5 - Math.sin(sim.rising * Math.PI) * 4.5
    camera.position.z += (back - camera.position.z) * ease
  })

  const sim = getSim()
  return (
    <>
      <Giants />
      <Specks />
      {sim.rocks.map((rock) => <RockView key={rock.id} rock={rock} />)}
      <Food />
      {sim.cells.map((cell) => <CellView key={cell.id} cell={cell} />)}
      {sim.genes.map((gene) => <GeneView key={gene.id} gene={gene} />)}
      <Pops />
    </>
  )
}
