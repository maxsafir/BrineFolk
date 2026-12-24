import { play } from '../game/audio'
import { announce } from '../game/news'
import { count, getGame, remark, setGame } from '../game/store'
import type { Cell, Sim } from './sim'

/** How many creatures won over by calling can swim along at once. */
const MOST_FRIENDS = 3
const HITS = 3
const REACH = 5.2
/** A ring this small, or smaller, counts as closed. */
export const CLOSED = 0.3

/** Two creatures calling back and forth. The ring closes from 1 to 0 on each turn. */
export interface Duet {
  cell: Cell
  hits: number
  ring: number
  missed: number
}

/**
 * Instead of biting, the player can call. A calm creature answers with a
 * closing ring, and calling again as it closes wins its trust bit by bit.
 */
export class Calls {
  duet: Duet | null = null
  private quietUntil = 0

  call(sim: Sim) {
    const { player } = sim
    if (player.dead || sim.rising || sim.time < this.quietUntil) return
    this.quietUntil = sim.time + 0.22
    sim.pop('call', player.x, player.y, 2.6)
    const { duet } = this
    if (!duet) {
      play('call')
      const cell = this.nearest(sim)
      if (cell) this.duet = { cell, hits: 0, ring: 1, missed: 0 }
      return
    }
    if (duet.ring > CLOSED) {
      this.scare(sim)
      return
    }
    duet.hits++
    duet.ring = 1
    duet.missed = 0
    play('answer', duet.hits)
    sim.pop('call', duet.cell.x, duet.cell.y, 3)
    if (duet.hits >= HITS) this.befriend(sim, duet.cell)
  }

  step(sim: Sim, dt: number) {
    const { duet } = this
    if (!duet) return
    const { cell } = duet
    const { player } = sim
    if (cell.dead || player.dead || sim.rising || Math.hypot(cell.x - player.x, cell.y - player.y) > REACH + 3) {
      this.duet = null
      return
    }
    // It waits and watches while the calls go back and forth.
    cell.mood = 'wander'
    cell.focus = null
    cell.calmUntil = sim.time + 2
    cell.thinkAt = sim.time + 0.5
    cell.goal = { x: cell.x + (player.x - cell.x) * 0.12, y: cell.y + (player.y - cell.y) * 0.12 }
    duet.ring -= dt / (1.25 - duet.hits * 0.17)
    if (duet.ring > -0.12) return
    duet.ring = 1
    if (++duet.missed > 2) this.duet = null
  }

  private nearest(sim: Sim) {
    const { player } = sim
    let best: Cell | null = null
    let distance = REACH
    for (const cell of sim.cells) {
      if (cell.dead || cell.species < 0 || cell.elite || cell.habit === 'ally' || cell.focus === player || cell.scale > player.scale * 2.2) continue
      const away = Math.hypot(cell.x - player.x, cell.y - player.y) - cell.scale
      if (away < distance) {
        best = cell
        distance = away
      }
    }
    return best
  }

  private scare(sim: Sim) {
    const { cell } = this.duet!
    cell.mood = cell.habit === 'hunter' && cell.scale > sim.player.scale ? 'chase' : 'flee'
    cell.focus = sim.player
    cell.thinkAt = sim.time + 2.5
    this.duet = null
    play('remove')
  }

  private befriend(sim: Sim, cell: Cell) {
    this.duet = null
    const mates = sim.cells.filter((c) => c.habit === 'ally' && c.species >= 0 && !c.dead)
    // A fourth friend takes the place of the one that came first.
    if (mates.length >= MOST_FRIENDS) mates[0].habit = 'grazer'
    cell.habit = 'ally'
    cell.health = sim.maxHealth(cell)
    sim.pop('gene', cell.x, cell.y, 3)
    play('friend')
    count('friend')
    remark('friend', String(cell.species))
    announce('friend', String(cell.species))
    const game = getGame()
    setGame({ dna: game.dna + 5, friends: game.friends.includes(cell.species) ? game.friends : [...game.friends, cell.species] })
    sim.learn(cell.species)
    sim.version++
  }
}
