import { play } from '../game/audio'
import { getGame } from '../game/store'
import type { Cell, Sim } from './sim'

/** One giant rules each layer. Each has a name, one trick, and a sign that gives it away. */
export const GIANTS = [
  { name: 'Old Gristle', hint: 'It shivers before it charges' },
  { name: 'The Lamplighter', hint: 'It fades out of sight' },
  { name: 'Mother Churn', hint: 'Dash away when it breathes in' },
  { name: 'Nine-in-One', hint: 'It sheds young ones, and tires' },
  { name: 'Shutface', hint: 'Wait until it opens' },
] as const

/** Plays the giant's trick. Its state lives on the cell, so the view can show the sign. */
export function giantTrick(sim: Sim, cell: Cell, dt: number) {
  const { player, time } = sim
  const { layer } = getGame()
  const dx = player.x - cell.x
  const dy = player.y - cell.y
  const distance = Math.hypot(dx, dy) || 1
  const near = distance < 7.5 && !player.dead
  cell.tell = Math.max(0, cell.tell - dt * 1.4)
  // Every trick wears it out. While it is dizzy it cannot bite, and hits count much more.
  const dizzy = (from: number, seconds: number) => {
    if (time < from || cell.dizzyAt >= from) return
    cell.dizzyAt = from
    cell.stunUntil = time + seconds
  }
  if (time < cell.stunUntil && Math.floor(time * 2) !== Math.floor((time - dt) * 2)) sim.pop('spark', cell.x + Math.cos(cell.heading) * cell.scale, cell.y + cell.scale * 0.9, 1)

  if (layer === 0) {
    if (cell.trickAt < time && near) {
      cell.trickAt = time + 5.5
      cell.windUntil = time + 0.9
      play('growl')
    }
    if (time < cell.windUntil) {
      cell.tell = 1
      cell.heading = Math.atan2(dy, dx)
      cell.lungeUntil = cell.windUntil + 0.55
    } else if (cell.windUntil) dizzy(cell.lungeUntil, 3)
  } else if (layer === 1) {
    const turn = Math.floor(time * 0.15)
    const out = near && time * 0.15 - turn < 0.55 && cell.hurt < 0.1
    if (near && time * 0.15 - turn >= 0.55) dizzy((turn + 0.55) / 0.15, 2.8)
    cell.fade += ((out ? 0.93 : 0) - cell.fade) * Math.min(1, dt * 2.6)
  } else if (layer === 2) {
    if (cell.trickAt < time && near) {
      cell.trickAt = time + 6.5
      cell.windUntil = time + 2.4
      play('growl')
    }
    if (time < cell.windUntil) {
      cell.tell = 1
      const pull = sim.dashing > 0 ? 0 : Math.max(0, 1 - distance / 8.5) * 26 * dt
      const v = player.body.linvel()
      player.body.setLinvel({ x: v.x - (dx / distance) * pull * 8, y: v.y - (dy / distance) * pull * 8, z: 0 }, true)
      player.tug = { x: (-dx / distance) * pull * 9, y: (-dy / distance) * pull * 9 }
      for (const f of sim.food) {
        const [x, y] = [cell.x - f.x, cell.y - f.y]
        if (Math.hypot(x, y) < 6) {
          f.vx += x * dt * 2
          f.vy += y * dt * 2
        }
      }
    } else if (cell.windUntil) dizzy(cell.windUntil, 3)
  } else if (layer === 3) {
    // Each young one it sheds costs it a little of itself.
    if (cell.trickAt < time && near && cell.shed < 8) {
      cell.trickAt = time + 7
      cell.shed++
      cell.tell = 1
      cell.stunUntil = time + 3
      cell.health = Math.max(cell.health * 0.5, cell.health - sim.maxHealth(cell) * 0.1)
      play('divide')
      const a = cell.heading + Math.PI
      const young = sim.spawn(cell.design, 'hunter', cell.scale * 0.36, cell.x + Math.cos(a) * cell.scale * 1.5, cell.y + Math.sin(a) * cell.scale * 1.5, cell.species)
      young.bornAt = cell.bornAt = time
      young.mood = 'chase'
      young.focus = player
      young.thinkAt = time + 6
    }
  } else {
    const turn = Math.floor(time * 0.14)
    cell.shut = time * 0.14 - turn < 0.45
    if (!cell.shut && near) dizzy((turn + 0.45) / 0.14, 2.8)
    if (cell.shut) {
      cell.tell = Math.max(cell.tell, 0.35)
      cell.goal = { x: cell.x, y: cell.y }
    }
  }
}
