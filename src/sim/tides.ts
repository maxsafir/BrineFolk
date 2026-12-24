import { play } from '../game/audio'
import { PARTNERS, PARTNER_IDS, type PartnerId } from '../game/partners'
import { getGame, setGame } from '../game/store'
import { speciesIn } from './layers'
import type { Place, Sim } from './sim'

/** Now and then the whole sea changes for a little while. */
export const TIDES = {
  bloom: { name: 'Bloom', hint: 'Food everywhere', seconds: 14, color: '#b9f06c' },
  snow: { name: 'Marine snow', hint: 'Scraps drift down', seconds: 16, color: '#fff4dc' },
  hunt: { name: 'Hunting party', hint: 'Beaten hunters pay double', seconds: 20, color: '#ff5f7e' },
  shadow: { name: 'Something huge', hint: 'Hide beside a rock', seconds: 11, color: '#f0a18c' },
  calm: { name: 'Calm water', hint: 'Hunters rest, guests come out', seconds: 18, color: '#8fd9ff' },
} as const
export type TideKind = keyof typeof TIDES
const KINDS = Object.keys(TIDES) as TideKind[]

export interface Guest {
  id: number
  kind: PartnerId
  x: number
  y: number
  vx: number
  vy: number
  was?: Place
}

/** The huge one that swims through. */
export interface Passer {
  x: number
  y: number
  dir: 1 | -1
  at: number
  /** Set once the player has been caught or has got away. */
  done: boolean
  was?: Place
}
const WARNING = 4.6
const PASSER_SPEED = 13
/** Half the height of its open mouth. */
const GAPE = 2.5

const FIRST_TIDE = 40
const GUEST_EVERY = 38

export class Tides {
  now: { kind: TideKind; until: number } | null = null
  guest: Guest | null = null
  passer: Passer | null = null
  private last: TideKind | null = null
  private nextTide = FIRST_TIDE
  private nextGuest = 22
  private dropAt = 0
  private ids = 1

  is(kind: TideKind) {
    return this.now?.kind === kind
  }

  begin(kind: TideKind, sim: Sim) {
    this.now = { kind, until: sim.time + TIDES[kind].seconds }
    this.last = kind
    play('tide')
    if (kind === 'hunt') {
      const hunters = speciesIn(getGame().layer).filter((k) => k.habit === 'hunter' && k.scale * 0.5 > sim.player.scale * 0.6 && k.scale * 0.5 < sim.player.scale * 1.5)
      for (let i = 0; i < 3 && hunters.length; i++) {
        const kind = hunters[i % hunters.length]
        const angle = Math.random() * 6.283
        const cell = sim.spawn(kind.design, 'hunter', kind.scale * 0.5, sim.player.x + Math.cos(angle) * 11, sim.player.y + Math.sin(angle) * 8, kind.index)
        cell.mood = 'chase'
        cell.focus = sim.player
        cell.thinkAt = sim.time + 7
      }
    }
    if (kind === 'shadow') {
      const { player } = sim
      const dir = Math.random() < 0.5 ? 1 : -1
      this.passer = { x: player.x - dir * 32, y: player.y, dir, at: sim.time, done: false }
      // There is always somewhere to hide.
      if (!sim.rocks.some((r) => Math.hypot(r.x - player.x, r.y - player.y) < 7.5)) {
        const side = Math.random() < 0.5 ? 1 : -1
        sim.addRock(player.x + side * 5, player.y + (Math.random() - 0.5) * 4, 1.35)
      }
      play('rumble')
      sim.version++
    }
    if (kind === 'calm') {
      this.nextGuest = sim.time
      for (const cell of sim.cells) if (cell.habit === 'hunter' && !cell.elite) cell.calmUntil = this.now.until
    }
  }

  step(sim: Sim, dt: number) {
    if (sim.rising) this.passer = null
    if (getGame().mode !== 'play' || sim.rising) return
    this.movePasser(sim, dt)
    if (this.now && sim.time > this.now.until) {
      this.now = null
      this.nextTide = sim.time + 42 + Math.random() * 28
    }
    if (!this.now && sim.time > this.nextTide && !sim.player.dead) {
      const choices = KINDS.filter((kind) => kind !== this.last)
      this.begin(choices[Math.floor(Math.random() * choices.length)], sim)
    }
    this.feedTide(sim)
    this.moveGuest(sim, dt)
  }

  /** Beside a rock, the player is out of reach. */
  hidden(sim: Sim) {
    const { player } = sim
    return sim.rocks.some((rock) => Math.hypot(rock.x - player.x, rock.y - player.y) < rock.size + player.scale + 0.9)
  }

  private movePasser(sim: Sim, dt: number) {
    const { passer } = this
    if (!passer) return
    const { player } = sim
    const age = sim.time - passer.at
    if (age < WARNING) {
      // It follows your trail until just before it comes.
      if (age < WARNING - 1.1) passer.y += (player.y - passer.y) * Math.min(1, dt * 3)
      passer.x = player.x - passer.dir * 24
      return
    }
    passer.x += passer.dir * PASSER_SPEED * dt
    sim.shake = Math.max(sim.shake, 0.35)
    const inMouth = (thing: { x: number; y: number }) => Math.abs(thing.y - passer.y) < GAPE && (thing.x - passer.x) * passer.dir > 1 && (thing.x - passer.x) * passer.dir < 4.4
    sim.food = sim.food.filter((f) => !inMouth(f))
    for (const cell of sim.cells) {
      if (cell === player || cell.dead || cell.elite || cell.habit === 'ally' || !inMouth(cell)) continue
      cell.dead = true
      sim.pop('burst', cell.x, cell.y, cell.scale)
    }
    if (!passer.done && (player.x - passer.x) * passer.dir < 1) {
      passer.done = true
      if (Math.abs(player.y - passer.y) < GAPE + 1.5 && !player.dead) setGame({ dna: getGame().dna + 5 })
      // It is a messy eater.
      for (let i = 0; i < 16; i++) sim.drop(i % 3 ? 'meat' : 'plant', player.x + (Math.random() - 0.5) * 8, passer.y + (Math.random() - 0.5) * 5, 1)
    } else if (!passer.done && inMouth(player) && !player.dead && !this.hidden(sim)) {
      passer.done = true
      sim.shake = 1
      player.hurt = 1
      play('hurt')
      sim.drain(player, sim.maxHealth(player) * 0.75)
      player.body.setLinvel({ x: passer.dir * 14, y: 6, z: 0 }, true)
    }
    if ((passer.x - player.x) * passer.dir > 30) {
      this.passer = null
      sim.version++
    }
  }

  private feedTide(sim: Sim) {
    if (!this.now || sim.time < this.dropAt || sim.food.length > 100) return
    const { player } = sim
    if (this.now.kind === 'bloom') {
      this.dropAt = sim.time + 0.24
      sim.drop('plant', player.x + (Math.random() - 0.5) * 17, player.y + (Math.random() - 0.5) * 9, 0.4)
    }
    if (this.now.kind === 'snow') {
      this.dropAt = sim.time + 0.26
      const f = sim.drop(Math.random() < 0.45 ? 'meat' : 'plant', player.x + (Math.random() - 0.5) * 20, player.y + 6 + Math.random() * 2, 0.2)
      f.sinks = true
    }
  }

  /** Guests drift by one at a time, shy but slower than the player. */
  private moveGuest(sim: Sim, dt: number) {
    const { player } = sim
    const { partners } = getGame()
    if (!this.guest) {
      if (sim.time < this.nextGuest) return
      const kinds = PARTNER_IDS.filter((id) => !partners.includes(id))
      const angle = Math.random() * 6.283
      this.guest = { id: this.ids++, kind: kinds[Math.floor(Math.random() * kinds.length)], x: player.x + Math.cos(angle) * 10, y: player.y + Math.sin(angle) * 7, vx: 0, vy: 0 }
      return
    }
    const { guest } = this
    const dx = guest.x - player.x
    const dy = guest.y - player.y
    const distance = Math.hypot(dx, dy) || 1
    const shy = distance < 3.6 ? 1.7 : 0
    const wantX = (dx / distance) * shy + Math.cos(sim.time * 0.5 + guest.id) * 0.5
    const wantY = (dy / distance) * shy + Math.sin(sim.time * 0.7 + guest.id) * 0.4
    guest.vx += (wantX - guest.vx) * dt * 3
    guest.vy += (wantY - guest.vy) * dt * 3
    guest.x += guest.vx * dt
    guest.y += guest.vy * dt
    if (distance > 24) {
      this.guest = null
      this.nextGuest = sim.time + 8
    } else if (!player.dead && sim.gap(player, guest.x, guest.y) < 0.25) {
      setGame({ offer: guest.kind })
      play('offer')
      sim.pop('spark', guest.x, guest.y, 3)
      this.guest = null
      this.nextGuest = sim.time + GUEST_EVERY
    }
  }
}

export const guestColor = (kind: PartnerId) => PARTNERS[kind].color
