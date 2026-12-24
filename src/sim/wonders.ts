import { play } from '../game/audio'
import { boostsOf } from '../game/boosts'
import { getGame, hasTrait } from '../game/store'
import { LAYERS } from './layers'
import type { Cell, Place, Sim } from './sim'

/** The one special rule of each layer. */
export interface Spark {
  id: number
  x: number
  y: number
}

export interface Virus {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  /** Where it holds on, as an angle around the player and a distance. */
  grip: { angle: number; distance: number } | null
  since: number
  was?: Place
}

const SPARKS = 7
const VIRUSES = 16
export const BEAM_GAP = 12
export const BEAM_HALF = 1.5

export class Wonders {
  sparks: Spark[] = []
  viruses: Virus[] = []
  private ids = 1
  private puffAt = 0
  private sun = 0
  private lit = false

  get kind() {
    return LAYERS[getGame().layer].wonder
  }

  step(sim: Sim, dt: number) {
    const { kind } = this
    if (kind === 'vents') this.vents(sim)
    if (kind === 'sparks') this.touchSparks(sim)
    else this.sparks = []
    if (kind === 'viruses') this.swarm(sim, dt)
    else this.viruses = []
    if (kind === 'beams') this.shine(sim, dt)
    if (kind === 'currents') this.ride(sim, dt)
  }

  /** Counts how far the current carries a player who swims along with it. */
  private ride(sim: Sim, dt: number) {
    const { player } = sim
    const flow = this.flow(player.x, player.y, sim.time)
    if (!player.dead && Math.abs(flow.x) > 1.2 && Math.sign(flow.x) === Math.sign(Math.cos(player.heading))) sim.achieve('wonder', Math.abs(flow.x) * dt)
  }

  /** Vents breathe on a slow cycle. From 0 to 1 while one is active. */
  ventPower(rockId: number, time: number) {
    if (this.kind !== 'vents' || rockId % 3 === 0) return 0
    const phase = (time * 0.13 + rockId * 0.37) % 1
    return phase < 0.24 ? Math.sin((phase / 0.24) * Math.PI) : 0
  }

  private vents(sim: Sim) {
    if (sim.time < this.puffAt) return
    this.puffAt = sim.time + 0.22
    for (const rock of sim.rocks) {
      const power = this.ventPower(rock.id, sim.time)
      if (power < 0.35 || sim.food.length > 110) continue
      const f = sim.drop(Math.random() < 0.8 ? 'plant' : 'meat', rock.x + (Math.random() - 0.5) * 0.5, rock.y + rock.size * 1.35, 0.5)
      f.vy = 2.6 + Math.random() * 1.6
      f.warm = true
    }
  }

  private touchSparks(sim: Sim) {
    const { player } = sim
    while (this.sparks.length < SPARKS) {
      const angle = Math.random() * 6.283
      const distance = 6 + Math.random() * 11
      this.sparks.push({ id: this.ids++, x: player.x + Math.cos(angle) * distance, y: player.y + Math.sin(angle) * distance * 0.8 })
    }
    this.sparks = this.sparks.filter((spark) => {
      const distance = Math.hypot(spark.x - player.x, spark.y - player.y)
      if (distance > 20) return false
      if (distance > 0.95 || player.dead) return true
      sim.pop('spark', spark.x, spark.y, 7)
      sim.zoomUntil = sim.time + 3
      play('spark')
      sim.achieve('wonder')
      for (const cell of sim.cells) {
        if (cell.habit !== 'hunter' || Math.hypot(cell.x - player.x, cell.y - player.y) > 8) continue
        cell.mood = 'flee'
        cell.focus = player
        cell.thinkAt = sim.time + 4
      }
      return false
    })
  }

  /** Bands of water that push everything sideways, some one way and some the other. */
  flow(x: number, y: number, time: number) {
    if (this.kind !== 'currents') return { x: 0, y: 0 }
    const band = Math.sin(y * 0.42 + Math.sin(x * 0.12 + time * 0.1) * 0.8)
    return { x: Math.sign(band) * Math.abs(band) ** 1.5 * 2.7, y: Math.cos(x * 0.25 + time * 0.2) * 0.45 }
  }

  get gripping() {
    return this.viruses.filter((v) => v.grip).length
  }

  private swarm(sim: Sim, dt: number) {
    const { player } = sim
    while (this.viruses.length < VIRUSES) {
      const angle = Math.random() * 6.283
      const distance = 9 + Math.random() * 8
      this.viruses.push({ id: this.ids++, x: player.x + Math.cos(angle) * distance, y: player.y + Math.sin(angle) * distance, vx: 0, vy: 0, angle: Math.random() * 6, grip: null, since: 0 })
    }
    const shaken = sim.dashing > 0
    this.viruses = this.viruses.filter((v) => {
      const dx = player.x - v.x
      const dy = player.y - v.y
      const distance = Math.hypot(dx, dy) || 1
      if (distance > 21) return false
      if (v.grip) {
        const slips = player.stats.slippery && sim.time - v.since > 1
        if (shaken || slips || player.dead) {
          sim.pop('hit', v.x, v.y, 0.7)
          if (shaken) {
            sim.nourish(1, 0.4, v.x, v.y)
            sim.achieve('wonder')
          }
          return false
        }
        v.x = player.x + Math.cos(v.grip.angle + player.heading) * v.grip.distance
        v.y = player.y + Math.sin(v.grip.angle + player.heading) * v.grip.distance
        v.angle = v.grip.angle + player.heading + Math.PI / 2
        sim.drain(player, (hasTrait('memory') ? 0.3 : 1.5) * boostsOf(getGame()).sickness * dt)
        return true
      }
      // The pores between chalk plates are too small for most viruses.
      const eager = player.stats.sheltered && v.id % 4 !== 0 ? 0 : player.dead ? 0 : distance < 5.5 ? 2.6 : 0.8
      v.vx += ((dx / distance) * eager + Math.sin(sim.time * 1.7 + v.id) * 0.9 - v.vx) * dt * 1.6
      v.vy += ((dy / distance) * eager + Math.cos(sim.time * 1.3 + v.id * 2) * 0.9 - v.vy) * dt * 1.6
      v.x += v.vx * dt
      v.y += v.vy * dt
      v.angle = Math.atan2(-dy, -dx) + Math.PI / 2
      if (sim.gap(player, v.x, v.y) < 0.12 && !shaken && !player.dead && this.gripping < 9) {
        v.grip = { angle: Math.atan2(-dy, -dx) - player.heading, distance }
        v.since = sim.time
      }
      return true
    })
  }

  /** Beams stand at even gaps and wander slowly. */
  beamAt(x: number, time: number) {
    if (this.kind !== 'beams') return 0
    const spot = x - time * 0.35 - Math.sin(time * 0.21) * 2
    const off = Math.abs((((spot % BEAM_GAP) + BEAM_GAP) % BEAM_GAP) - BEAM_GAP / 2)
    return Math.max(0, 1 - off / BEAM_HALF)
  }

  private shine(sim: Sim, dt: number) {
    const { player } = sim
    const lit = this.beamAt(player.x, sim.time) >= 0.15
    if (lit && !this.lit && !player.dead) sim.achieve('wonder')
    this.lit = lit
    if (player.dead || !lit) return
    if (player.stats.light > 0.6) {
      player.health = Math.min(sim.maxHealth(player), player.health + (2 + player.stats.light) * dt)
      this.sun += dt
      if (this.sun > 0.5) {
        this.sun = 0
        sim.grow(0.5)
      }
    } else if (!hasTrait('shade') && !player.stats.sheltered) {
      sim.drain(player, 5 * dt)
      player.hurt = Math.max(player.hurt, 0.18)
    }
  }
}

/** True when two cells are on the player's side. */
export const friends = (a: Cell, b: Cell) =>
  (a.habit === 'player' || a.habit === 'ally') && (b.habit === 'player' || b.habit === 'ally')
