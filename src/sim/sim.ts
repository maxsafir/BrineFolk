import RAPIER from '@dimforge/rapier3d-compat'
import type { Design, PartType } from '../creature/design'
import { hullOf, statsOf, type Stats } from '../creature/stats'
import type { Habit } from '../creature/random'
import { play } from '../game/audio'
import { enterLayer, getGame, setGame, unlock } from '../game/store'
import { LAYERS, RISE_SCALE, speciesIn } from './layers'

/**
 * The living world, kept apart from drawing. Everything swims in one flat
 * plane seen from the side, so up always means toward the light.
 */
export interface Cell {
  id: number
  design: Design
  stats: Stats
  habit: Habit | 'player'
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  x: number
  y: number
  scale: number
  heading: number
  /** Rolls over when facing left, so its top stays on top. 1 or -1 at rest. */
  up: number
  health: number
  speed: number
  hurt: number
  biteAt: number
  stingAt: number
  goal: { x: number; y: number }
  thinkAt: number
  /** The cell it is chasing or running from. */
  focus: Cell | null
  mood: 'wander' | 'chase' | 'flee'
  calmUntil: number
  dead: boolean
}

export interface Food {
  id: number
  kind: 'plant' | 'meat'
  x: number
  y: number
  vx: number
  vy: number
  size: number
}

export interface Rock {
  id: number
  x: number
  y: number
  size: number
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
}

export interface Gene {
  id: number
  x: number
  y: number
  part: PartType
}

export interface Pop {
  id: number
  x: number
  y: number
  kind: 'eat' | 'hit' | 'burst' | 'gene'
  size: number
  at: number
}

const STEP = 1 / 60
const CELLS = 15
const FOOD = 46
const ROCKS = 7
const NEAR = 12.5
const FAR = 22
const RISE_SECONDS = 2.8
const LIE_DOWN = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const between = (a: number, b: number) => a + Math.random() * (b - a)

export class Sim {
  time = 0
  cells: Cell[] = []
  food: Food[] = []
  rocks: Rock[] = []
  genes: Gene[] = []
  pops: Pop[] = []
  player: Cell
  /** Where the player wants to go, as a direction with strength 0 to 1. */
  steer = { x: 0, y: 0 }
  dashing = 0
  dashReady = 1
  /** Counts up from 0 to 1 while rising to the next layer. */
  rising = 0
  respawn = 0
  /** Goes up when the set of things to draw changes. */
  version = 0
  private world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  private ids = 1
  private rest = 0

  constructor() {
    this.player = this.spawn(getGame().design, 'player', this.playerScale(), 0, 0)
    this.fill(true)
  }

  private playerScale() {
    const { layer, growth } = getGame()
    return 0.44 + 0.2 * Math.min(1, growth / LAYERS[layer].need)
  }

  private spawn(design: Design, habit: Cell['habit'], scale: number, x: number, y: number): Cell {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, 0).enabledTranslations(true, true, false).lockRotations(),
    )
    const stats = statsOf(design)
    const cell: Cell = {
      id: this.ids++, design, stats, habit, body,
      collider: this.world.createCollider(RAPIER.ColliderDesc.capsule(1, 1), body),
      x, y, scale, heading: Math.random() * 6.28, up: 1, health: 0, speed: 0, hurt: 0,
      biteAt: 0, stingAt: 0, goal: { x, y }, thinkAt: 0, focus: null, mood: 'wander', calmUntil: 0, dead: false,
    }
    cell.health = this.maxHealth(cell)
    this.fit(cell)
    this.cells.push(cell)
    this.version++
    return cell
  }

  maxHealth(cell: Cell) {
    return cell.stats.health * (cell.habit === 'player' ? 1 : (cell.scale / 0.5) ** 1.5 * 0.75)
  }

  private fit(cell: Cell) {
    const hull = hullOf(cell.design)
    cell.collider.setHalfHeight(hull.half * cell.scale)
    cell.collider.setRadius(hull.radius * cell.scale)
    cell.collider.setRotationWrtParent(LIE_DOWN)
  }

  /** Gives the player a newly edited body. */
  reshape(design: Design) {
    this.player.design = design
    this.player.stats = statsOf(design)
    this.player.health = this.maxHealth(this.player)
    this.fit(this.player)
    this.version++
  }

  /** Turns a place on a creature into a place in the water. */
  toWorld(cell: Cell, x: number, y: number) {
    const c = Math.cos(cell.heading)
    const s = Math.sin(cell.heading)
    const side = y * Math.sign(cell.up || 1)
    return { x: cell.x + (x * c - side * s) * cell.scale, y: cell.y + (x * s + side * c) * cell.scale }
  }

  /** How far a point is from a creature's skin. Negative means inside. */
  private gap(cell: Cell, x: number, y: number) {
    const hull = hullOf(cell.design)
    const dx = x - cell.x
    const dy = y - cell.y
    const along = dx * Math.cos(cell.heading) + dy * Math.sin(cell.heading)
    const half = hull.half * cell.scale
    const nearest = Math.max(-half, Math.min(half, along))
    return Math.hypot(dx - Math.cos(cell.heading) * nearest, dy - Math.sin(cell.heading) * nearest) - hull.radius * cell.scale
  }

  private place(initial: boolean) {
    const angle = Math.random() * Math.PI * 2
    const distance = initial ? between(5, 19) : between(NEAR, 19)
    return { x: this.player.x + Math.cos(angle) * distance * 1.15, y: this.player.y + Math.sin(angle) * distance * 0.8 }
  }

  private fill(initial = false) {
    const { layer } = getGame()
    const kinds = speciesIn(layer)
    const others = this.cells.length - 1
    if (others < CELLS) {
      const big = this.cells.filter((c) => c.habit === 'hunter' && c.scale > this.player.scale * 1.1).length
      const pool = big >= 3 ? kinds.filter((k) => k.habit === 'grazer' || k.scale * 0.5 < this.player.scale) : kinds
      const kind = pool[Math.floor(Math.random() * pool.length)]
      const at = this.place(initial)
      this.spawn(kind.design, kind.habit, kind.scale * 0.5 * between(0.88, 1.12), at.x, at.y)
    }
    if (this.food.length < FOOD) {
      const at = this.place(initial)
      const count = 3 + Math.floor(Math.random() * 5)
      const kind = Math.random() < 0.72 ? 'plant' : 'meat'
      for (let i = 0; i < count; i++) this.drop(kind, at.x + between(-1, 1), at.y + between(-1, 1), 0.3)
    }
    if (this.rocks.length < ROCKS) {
      const at = this.place(initial)
      const size = between(0.7, 1.7)
      if (this.rocks.every((r) => Math.hypot(r.x - at.x, r.y - at.y) > r.size + size + 2)) {
        const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(at.x, at.y, 0))
        this.rocks.push({ id: this.ids++, ...at, size, body, collider: this.world.createCollider(RAPIER.ColliderDesc.ball(size * 0.86), body) })
        this.version++
      }
    }
    if (initial && (this.cells.length <= CELLS || this.food.length < FOOD)) this.fill(true)
  }

  private drop(kind: Food['kind'], x: number, y: number, push: number) {
    const angle = Math.random() * 6.28
    this.food.push({ id: this.ids++, kind, x, y, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push, size: between(0.8, 1.2) })
  }

  private pop(kind: Pop['kind'], x: number, y: number, size = 1) {
    this.pops.push({ id: this.ids++, kind, x, y, size, at: this.time })
    if (this.pops.length > 40) this.pops.shift()
  }

  dash() {
    if (this.dashReady < 1 || this.player.dead || this.rising) return
    this.dashing = 0.3 + 0.1 * Math.min(4, this.player.stats.dash)
    this.dashReady = 0
    play('dash')
  }

  /** Moves the world on by real time, in small fixed steps. */
  advance(seconds: number) {
    this.rest = Math.min(0.1, this.rest + seconds)
    while (this.rest >= STEP) {
      this.rest -= STEP
      this.step()
    }
  }

  step() {
    this.time += STEP
    this.dashing = Math.max(0, this.dashing - STEP)
    this.dashReady = Math.min(1, this.dashReady + STEP / 1.3)
    if (this.rising) this.rise()

    for (const cell of this.cells) this.move(cell)
    this.world.step()
    for (const cell of this.cells) {
      const at = cell.body.translation()
      cell.x = at.x
      cell.y = at.y
    }
    this.feed()
    if (!this.rising) this.fight()
    this.collectGenes()
    this.tidy()
    this.fill()
  }

  private move(cell: Cell) {
    const isPlayer = cell === this.player
    let dx = 0
    let dy = 0
    let effort = 1
    if (isPlayer) {
      if (!cell.dead) ({ x: dx, y: dy } = this.steer)
      effort = Math.min(1, Math.hypot(dx, dy))
      cell.scale += (this.playerScale() - cell.scale) * (this.rising ? 0.02 : 0.05)
      this.fit(cell)
    } else {
      this.think(cell)
      dx = cell.goal.x - cell.x
      dy = cell.goal.y - cell.y
      effort = cell.mood === 'wander' ? 0.45 : 1
    }

    if (Math.hypot(dx, dy) > 0.05) {
      const turn = wrap(Math.atan2(dy, dx) - cell.heading)
      const most = cell.stats.turn * (isPlayer ? 1.5 : 0.8) * STEP
      cell.heading = wrap(cell.heading + Math.max(-most, Math.min(most, turn)))
      // Swim gently until facing the right way.
      effort *= 0.35 + 0.65 * Math.max(0, Math.cos(turn))
    }
    const facing = Math.cos(cell.heading)
    if (Math.abs(facing) > 0.15) cell.up += (Math.sign(facing) - cell.up) * 0.12

    const pace = isPlayer ? (this.dashing > 0 ? 2.5 : 1) : 0.62
    const target = cell.stats.speed * effort * pace * (isPlayer ? 1.05 : 0.8 + 0.4 * Math.min(1, cell.scale))
    // Thick water: speed follows effort almost at once, with no coasting.
    cell.speed += (target - cell.speed) * 0.2
    const knock = cell.body.linvel()
    const keep = cell.hurt > 0.5 ? 0.85 : 0.1
    cell.body.setLinvel({
      x: Math.cos(cell.heading) * cell.speed * (1 - keep) + knock.x * keep,
      y: Math.sin(cell.heading) * cell.speed * (1 - keep) + knock.y * keep,
      z: 0,
    }, true)
    const half = cell.heading / 2
    cell.body.setRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }, true)

    cell.hurt = Math.max(0, cell.hurt - STEP * 2.6)
    const light = 0.4 + getGame().layer * 0.25
    cell.health = Math.min(this.maxHealth(cell), cell.health + cell.stats.heal * light * STEP)
  }

  private think(cell: Cell) {
    if (this.time < cell.thinkAt && cell.mood === 'wander') return
    if (cell.mood !== 'wander') {
      const other = cell.focus
      const distance = other ? Math.hypot(other.x - cell.x, other.y - cell.y) : 99
      if (!other || other.dead || distance > 8 || this.time > cell.thinkAt) {
        cell.mood = 'wander'
        cell.focus = null
        cell.calmUntil = this.time + 4
        cell.thinkAt = 0
      } else if (cell.mood === 'chase') cell.goal = { x: other.x, y: other.y }
      else cell.goal = { x: cell.x * 2 - other.x, y: cell.y * 2 - other.y }
      return
    }

    cell.thinkAt = this.time + between(0.3, 0.7)
    if (this.time > cell.calmUntil) {
      const sight = 2.4 + cell.stats.sight * 0.9
      let best: Cell | null = null
      let nearest = sight
      for (const other of this.cells) {
        if (other === cell || other.dead) continue
        const distance = Math.hypot(other.x - cell.x, other.y - cell.y) / (1 + (other === this.player ? other.stats.lure * 0.25 : 0))
        const prey = cell.habit === 'hunter' && other.scale < cell.scale * 1.15 && other.design !== cell.design
        const threat = other.stats.bite > 5 && other.scale > cell.scale * 1.15 && other.habit !== 'grazer'
        if ((prey || threat) && distance < nearest) {
          best = other
          nearest = distance
        }
      }
      if (best) {
        cell.focus = best
        cell.mood = cell.habit === 'hunter' && best.scale < cell.scale * 1.15 ? 'chase' : 'flee'
        cell.thinkAt = this.time + (cell.mood === 'chase' ? 5 : 2.5)
        return
      }
    }
    if (Math.hypot(cell.goal.x - cell.x, cell.goal.y - cell.y) < 0.8 || Math.random() < 0.12) {
      const wants = cell.habit === 'hunter' ? 'meat' : 'plant'
      const bite = this.food.find((f) => f.kind === wants && Math.hypot(f.x - cell.x, f.y - cell.y) < 5)
      cell.goal = bite ? { x: bite.x, y: bite.y } : { x: cell.x + between(-6, 6), y: cell.y + between(-4, 4) }
    }
  }

  private feed() {
    for (const f of this.food) {
      f.x += f.vx * STEP
      f.y += f.vy * STEP
      f.vx *= 0.985
      f.vy *= 0.985
    }
    for (const cell of this.cells) {
      if (cell.dead) continue
      for (const mouth of cell.stats.mouths) {
        const at = this.toWorld(cell, mouth.x, mouth.y)
        const reach = mouth.reach * cell.scale + 0.2
        this.food = this.food.filter((f) => {
          if (f.kind === 'plant' ? !mouth.plants : !mouth.meat) return true
          const dx = at.x - f.x
          const dy = at.y - f.y
          const distance = Math.hypot(dx, dy)
          if (cell === this.player && distance < reach + 0.5) {
            f.vx += dx * 0.5
            f.vy += dy * 0.5
          }
          if (distance > reach) return true
          if (cell === this.player) this.nourish(1, 1, f.x, f.y)
          return false
        })
      }
    }
  }

  private nourish(growth: number, dna: number, x: number, y: number) {
    const game = getGame()
    const { need } = LAYERS[game.layer]
    this.player.health = Math.min(this.maxHealth(this.player), this.player.health + 3)
    this.pop('eat', x, y)
    play('eat')
    if (this.rising) return
    setGame({ growth: Math.min(need, game.growth + growth), dna: game.dna + dna })
    if (game.growth + growth >= need) this.startRise()
  }

  private fight() {
    for (const a of this.cells) {
      if (a.dead) continue
      for (const b of this.cells) {
        if (a === b || b.dead || Math.hypot(a.x - b.x, a.y - b.y) > (a.scale + b.scale) * 2.6) continue
        if (a.habit !== 'player' && b.habit !== 'player' && a.design === b.design) continue

        if (this.time > a.biteAt && (a === this.player || a.focus === b || b.focus === a)) {
          for (const mouth of a.stats.mouths) {
            const at = this.toWorld(a, mouth.x, mouth.y)
            if (!mouth.meat || this.gap(b, at.x, at.y) > mouth.reach * a.scale) continue
            const swallowed = b.scale < a.scale * 0.5 && b.habit !== 'player'
            const ratio = Math.min(2, a.scale / b.scale)
            a.biteAt = this.time + 0.5
            this.damage(b, swallowed ? 999 : mouth.bite * ratio, a)
            if (a === this.player) play('bite')
            break
          }
        }
        for (const spike of a.stats.spikes) {
          const at = this.toWorld(a, spike.x, spike.y)
          if (b.hurt < 0.2 && this.gap(b, at.x, at.y) < 0.04) this.damage(b, spike.power * Math.min(1.6, a.scale / b.scale), a)
        }
      }
    }
  }

  private damage(cell: Cell, amount: number, by: Cell) {
    if (cell.dead) return
    cell.health -= amount / (1 + cell.stats.guard)
    cell.hurt = 1
    const dx = cell.x - by.x
    const dy = cell.y - by.y
    const d = Math.hypot(dx, dy) || 1
    const push = 3.2 * Math.min(1.5, by.scale / cell.scale)
    cell.body.setLinvel({ x: (dx / d) * push, y: (dy / d) * push, z: 0 }, true)
    this.pop('hit', cell.x - (dx / d) * 0.3, cell.y - (dy / d) * 0.3)
    if (cell === this.player) play('hurt')
    else if (cell.habit === 'grazer' || cell.scale < by.scale) {
      cell.mood = 'flee'
      cell.focus = by
      cell.thinkAt = this.time + 2.5
    } else {
      cell.mood = 'chase'
      cell.focus = by
      cell.thinkAt = this.time + 4
    }
    if (cell.stats.sting && this.time > cell.stingAt && !by.dead && cell.health > 0) {
      cell.stingAt = this.time + 2.5
      if (cell === this.player) play('sting')
      by.stingAt = this.time + 1
      this.damage(by, cell.stats.sting, cell)
    }
    if (cell.health <= 0) this.kill(cell, by)
  }

  private kill(cell: Cell, by: Cell) {
    cell.dead = true
    this.pop('burst', cell.x, cell.y, cell.scale * 2)
    const chunks = Math.round(2 + cell.scale * 5)
    for (let i = 0; i < chunks; i++) this.drop('meat', cell.x + between(-0.3, 0.3), cell.y + between(-0.3, 0.3), 1.6)
    if (cell === this.player) {
      this.respawn = 1.6
      setGame({ growth: Math.floor(getGame().growth * 0.85) })
    } else if (by === this.player) {
      setGame({ dna: getGame().dna + 3 })
      const { unlocked } = getGame()
      const found = cell.design.parts.find((p) => !unlocked.includes(p.type) && !this.genes.some((g) => g.part === p.type))
      if (found && this.genes.length < 3) {
        this.genes.push({ id: this.ids++, x: cell.x, y: cell.y, part: found.type })
        this.version++
      }
    }
  }

  /** Genes from another creature can be soaked up, along with the part they make. */
  private collectGenes() {
    if (this.player.dead) return
    const before = this.genes.length
    this.genes = this.genes.filter((gene) => {
      const dx = this.player.x - gene.x
      const dy = this.player.y - gene.y
      const distance = Math.hypot(dx, dy)
      if (distance < 3) {
        gene.x += (dx / distance) * 0.05
        gene.y += (dy / distance) * 0.05
      }
      if (distance > 0.9) return true
      unlock([gene.part])
      this.pop('gene', gene.x, gene.y, 2)
      play('gene')
      return false
    })
    if (this.genes.length !== before) this.version++
  }

  private startRise() {
    this.rising = 0.0001
    play('rise')
    const { layer } = getGame()
    if (layer === LAYERS.length - 1) return
    enterLayer(layer + 1)
  }

  /** You grow, so everything around you seems to shrink. */
  private rise() {
    const step = STEP / RISE_SECONDS
    this.rising += step
    const final = getGame().growth > 0
    if (!final) {
      const f = RISE_SCALE ** step
      const { x, y } = this.player
      const pull = <T extends { x: number; y: number }>(thing: T) => {
        thing.x = x + (thing.x - x) * f
        thing.y = y + (thing.y - y) * f
        return thing
      }
      for (const cell of this.cells) {
        if (cell === this.player) continue
        cell.scale *= f
        pull(cell)
        cell.health *= f
        cell.body.setTranslation({ x: cell.x, y: cell.y, z: 0 }, true)
        this.fit(cell)
      }
      for (const rock of this.rocks) {
        rock.size *= f
        pull(rock)
        rock.body.setTranslation({ x: rock.x, y: rock.y, z: 0 }, true)
        rock.collider.setRadius(rock.size * 0.86)
      }
      this.food.forEach(pull)
      this.genes.forEach(pull)
    }
    if (this.rising >= 1) {
      this.rising = 0
      if (final) setGame({ mode: 'end' })
    }
  }

  private tidy() {
    const far = (thing: { x: number; y: number }, limit = FAR) =>
      Math.abs(thing.x - this.player.x) > limit * 1.15 || Math.abs(thing.y - this.player.y) > limit * 0.85
    const before = this.cells.length + this.rocks.length
    this.cells = this.cells.filter((cell) => {
      if (cell === this.player || (!cell.dead && !far(cell) && cell.scale > 0.075)) return true
      this.world.removeRigidBody(cell.body)
      cell.dead = true
      return false
    })
    this.rocks = this.rocks.filter((rock) => {
      if (!far(rock) && rock.size > 0.35) return true
      this.world.removeRigidBody(rock.body)
      return false
    })
    this.food = this.food.filter((f) => !far(f))
    this.genes = this.genes.filter((g) => !far(g, 30))
    this.pops = this.pops.filter((p) => this.time - p.at < 1)
    if (this.cells.length + this.rocks.length !== before) this.version++

    if (this.respawn > 0) {
      this.respawn -= STEP
      if (this.respawn <= 0) {
        this.player.dead = false
        this.player.health = this.maxHealth(this.player)
        for (const cell of this.cells) {
          cell.calmUntil = this.time + 4
          if (cell !== this.player && Math.hypot(cell.x - this.player.x, cell.y - this.player.y) < 5) cell.dead = true
        }
        this.version++
      }
    }
  }
}

let current: Sim | null = null
export const getSim = () => (current ??= new Sim())
/** Starts the water over, for a new game. */
export const resetSim = () => {
  current = null
}
export const loadPhysics = () => RAPIER.init()
