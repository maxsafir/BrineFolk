import RAPIER from '@dimforge/rapier3d-compat'
import type { Design } from '../creature/design'
import { hullOf, statsOf, type Effects, type Stats } from '../creature/stats'
import type { Habit } from '../creature/random'
import { play } from '../game/audio'
import { announce } from '../game/news'
import { absorb, enterLayer, getGame, has, hasTrait, mutate, setGame } from '../game/store'
import { pressure } from '../game/tree'
import { LAYERS, RISE_SCALE, eliteOf, speciesIn } from './layers'
import { Wonders, friends } from './wonders'

/**
 * The living world, kept apart from drawing. Everything swims in one flat
 * plane seen from the side, so up always means toward the light.
 */
export interface Cell {
  id: number
  design: Design
  stats: Stats
  habit: Habit | 'player' | 'ally'
  /** Species number, or -1 for the player's own kind. */
  species: number
  elite: boolean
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
  /** Poison taken each second, until it wears off. */
  venom: number
  venomUntil: number
  venomBy: Cell | null
  stunUntil: number
  /** How much rivals have adapted to the player: health, speed and bite. */
  tough: number
  quick: number
  fierce: number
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
  layer: number
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
}

export interface Gene {
  id: number
  x: number
  y: number
  /** Tree id of what it unlocks. */
  unlocks: string
}

export interface Cloud {
  id: number
  x: number
  y: number
  size: number
  power: number
  venom: number
  at: number
}

export interface Pop {
  id: number
  x: number
  y: number
  kind: 'eat' | 'hit' | 'burst' | 'gene' | 'spark'
  size: number
  at: number
}

const STEP = 1 / 60
const CLOUD_SECONDS = 4.5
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
  clouds: Cloud[] = []
  wonders = new Wonders()
  player: Cell
  /** Where the player wants to go, as a direction with strength 0 to 1. */
  steer = { x: 0, y: 0 }
  dashing = 0
  dashReady = 1
  cloudReady = 1
  /** While this lasts, the player swims faster. */
  zoomUntil = 0
  /** Camera shake, from 0 to 1. */
  shake = 0
  /** The creature being studied, and how far along that is. */
  study: { cell: Cell; done: number } | null = null
  /** Counts up from 0 to 1 while rising to the next layer. */
  rising = 0
  respawn = 0
  /** Goes up when the set of things to draw changes. */
  version = 0
  private world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  private ids = 1
  private rest = 0
  private eliteLayer = -1
  private twinAt = 0

  constructor() {
    this.player = this.spawn(getGame().design, 'player', this.playerScale(), 0, 0)
    this.fill(true)
  }

  private playerScale() {
    const { layer, growth } = getGame()
    return 0.44 + 0.2 * Math.min(1, growth / LAYERS[layer].need)
  }

  private spawn(design: Design, habit: Cell['habit'], scale: number, x: number, y: number, species = -1): Cell {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, 0).enabledTranslations(true, true, false).lockRotations(),
    )
    const stats = statsOf(design)
    const adapt = pressure(getGame().owned)
    const rival = habit === 'hunter' ? 1 : habit === 'grazer' ? 0.4 : 0
    const cell: Cell = {
      id: this.ids++, design, stats, habit, body,
      collider: this.world.createCollider(RAPIER.ColliderDesc.capsule(1, 1), body),
      x, y, scale, heading: Math.random() * 6.28, up: 1, health: 0, speed: 0, hurt: 0,
      biteAt: 0, stingAt: 0, goal: { x, y }, thinkAt: 0, focus: null, mood: 'wander', calmUntil: 0,
      species, elite: false, venom: 0, venomUntil: 0, venomBy: null, stunUntil: 0,
      tough: 1 + 0.07 * adapt.fight * rival, quick: 1 + 0.025 * adapt.move * rival, fierce: 1 + 0.05 * (adapt.feed + adapt.live * 0.5) * rival,
      dead: false,
    }
    cell.health = this.maxHealth(cell)
    this.fit(cell)
    this.cells.push(cell)
    this.version++
    return cell
  }

  maxHealth(cell: Cell) {
    if (cell.habit === 'player') return cell.stats.health
    return cell.stats.health * (cell.scale / 0.5) ** 1.5 * (cell.habit === 'ally' ? 1.2 : 0.75) * cell.tough * (cell.elite ? 2.2 : 1)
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
    for (const cell of this.cells) {
      if (cell.habit !== 'ally') continue
      cell.design = design
      cell.stats = this.player.stats
      this.fit(cell)
    }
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
  gap(cell: Cell, x: number, y: number) {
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
    const others = this.cells.filter((c) => c.habit !== 'player' && c.habit !== 'ally').length
    if (others < CELLS) {
      const big = this.cells.filter((c) => c.habit === 'hunter' && c.scale > this.player.scale * 1.1).length
      const pool = big >= 3 ? kinds.filter((k) => k.habit === 'grazer' || k.scale * 0.5 < this.player.scale) : kinds
      const kind = pool[Math.floor(Math.random() * pool.length)]
      const at = this.place(initial)
      this.spawn(kind.design, kind.habit, kind.scale * 0.5 * between(0.88, 1.12), at.x, at.y, kind.index)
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
        this.rocks.push({ id: this.ids++, ...at, size, layer, body, collider: this.world.createCollider(RAPIER.ColliderDesc.ball(size * 0.86), body) })
        this.version++
      }
    }
    if (!initial) this.special()
    if (initial && (this.cells.length <= CELLS || this.food.length < FOOD)) this.fill(true)
  }

  /** The layer's giant, and the player's daughters. */
  private special() {
    const { layer, growth } = getGame()
    if (this.rising || this.player.dead) return
    if (this.eliteLayer !== layer && growth > LAYERS[layer].need * 0.4) {
      this.eliteLayer = layer
      const kind = eliteOf(layer)
      const at = this.place(false)
      const giant = this.spawn(kind.design, 'hunter', this.player.scale * 1.75, at.x, at.y, kind.index)
      giant.elite = true
      giant.health = this.maxHealth(giant)
      announce('giant', String(kind.index))
    }
    const wanted = Number(hasTrait('twin1')) + Number(hasTrait('twin2'))
    if (this.time > this.twinAt && this.cells.filter((c) => c.habit === 'ally').length < wanted) {
      this.twinAt = this.time + 12
      this.spawn(this.player.design, 'ally', this.player.scale * 0.6, this.player.x - 1, this.player.y - 0.6)
    }
  }

  drop(kind: Food['kind'], x: number, y: number, push: number) {
    const angle = Math.random() * 6.28
    const f: Food = { id: this.ids++, kind, x, y, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push, size: between(0.8, 1.2) }
    this.food.push(f)
    return f
  }

  pop(kind: Pop['kind'], x: number, y: number, size = 1) {
    this.pops.push({ id: this.ids++, kind, x, y, size, at: this.time })
    if (this.pops.length > 40) this.pops.shift()
  }

  dash() {
    if (this.dashReady < 1 || this.player.dead || this.rising) return
    this.dashing = 0.3 + 0.1 * Math.min(4, this.player.stats.glide)
    this.dashReady = 0
    play('dash')
  }

  /** Leaves a poison cloud behind the player. */
  puff() {
    const { cloud } = this.player.stats
    if (!cloud || this.cloudReady < 1 || this.player.dead) return
    this.cloudReady = 0
    this.clouds.push({ id: this.ids++, x: this.player.x, y: this.player.y, size: cloud.size, power: cloud.power, venom: cloud.venom, at: this.time })
    this.version++
    play('cloud')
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
    this.dashReady = Math.min(1, this.dashReady + (STEP / 1.5) * this.player.stats.dash)
    this.cloudReady = Math.min(1, this.cloudReady + STEP / 7)
    this.shake = Math.max(0, this.shake - STEP * 2.2)
    if (this.rising) this.rise()

    for (const cell of this.cells) this.move(cell)
    this.world.step()
    for (const cell of this.cells) {
      const at = cell.body.translation()
      cell.x = at.x
      cell.y = at.y
    }
    this.feed()
    this.wonders.step(this, STEP)
    this.reel()
    this.choke()
    this.observe()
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

    const stunned = this.time < cell.stunUntil
    const zoom = isPlayer && this.time < this.zoomUntil ? 1.35 : 1
    const pace = isPlayer ? (this.dashing > 0 ? 2.5 : 1) : cell.habit === 'ally' ? 1.15 : 0.62 * cell.quick
    // Floats help on the way up. Viruses hanging on slow you down.
    const lift = Math.sin(cell.heading) * cell.stats.lift * 0.45
    const load = isPlayer ? Math.max(0.55, 1 - this.wonders.gripping * 0.06) : 1
    const target = stunned ? 0 : (cell.stats.speed * (1 + Math.max(-0.2, lift)) * effort * pace * zoom * load) * (isPlayer ? 1.05 : 0.8 + 0.4 * Math.min(1, cell.scale))
    // Thick water: speed follows effort almost at once, with no coasting.
    cell.speed += (target - cell.speed) * 0.2
    const knock = cell.body.linvel()
    const keep = cell.hurt > 0.5 ? 0.85 : 0.1
    const flow = this.wonders.flow(cell.x, cell.y, this.time)
    cell.body.setLinvel({
      x: (Math.cos(cell.heading) * cell.speed + flow.x) * (1 - keep) + knock.x * keep,
      y: (Math.sin(cell.heading) * cell.speed + flow.y) * (1 - keep) + knock.y * keep,
      z: 0,
    }, true)
    const half = cell.heading / 2
    cell.body.setRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }, true)

    cell.hurt = Math.max(0, cell.hurt - STEP * 2.6)
    if (this.time < cell.venomUntil) this.drain(cell, cell.venom * STEP, cell.venomBy)
    const bright = getGame().layer * 0.25
    if (!cell.dead) cell.health = Math.min(this.maxHealth(cell), cell.health + (cell.stats.heal * 0.6 + cell.stats.light * bright) * STEP)
  }

  /** Slow harm with no knockback: poison, viruses and burning light. */
  drain(cell: Cell, amount: number, by: Cell | null = null) {
    if (cell.dead) return
    cell.health -= amount
    if (cell.health <= 0) this.kill(cell, by ?? cell)
  }

  private poison(cell: Cell, venom: number, by: Cell | null) {
    if (venom <= 0) return
    cell.venom = Math.max(this.time < cell.venomUntil ? cell.venom : 0, venom)
    cell.venomUntil = this.time + 3
    cell.venomBy = by
  }

  /** Lassos drag food and small prey toward the mouth. */
  private reel() {
    const { player } = this
    if (player.dead) return
    for (const lasso of player.stats.lassos) {
      const at = this.toWorld(player, lasso.x, lasso.y)
      const reach = lasso.reach * player.scale * 2
      const pull = 0.07 * lasso.strength
      for (const f of this.food) {
        const dx = player.x - f.x
        const dy = player.y - f.y
        if (Math.hypot(at.x - f.x, at.y - f.y) > reach) continue
        f.vx += dx * pull
        f.vy += dy * pull
      }
      for (const cell of this.cells) {
        if (cell === player || cell.habit === 'ally' || cell.dead || cell.scale > player.scale * 0.85) continue
        if (Math.hypot(at.x - cell.x, at.y - cell.y) > reach) continue
        const v = cell.body.linvel()
        cell.body.setLinvel({ x: v.x + (player.x - cell.x) * pull * 3, y: v.y + (player.y - cell.y) * pull * 3, z: 0 }, true)
        cell.speed *= 0.93
        this.poison(cell, lasso.venom, player)
        if (lasso.shock && Math.random() < 0.01) cell.stunUntil = this.time + lasso.shock
      }
    }
  }

  private choke() {
    const before = this.clouds.length
    this.clouds = this.clouds.filter((cloud) => this.time - cloud.at < CLOUD_SECONDS)
    if (this.clouds.length !== before) this.version++
    for (const cloud of this.clouds) {
      for (const cell of this.cells) {
        if (cell.habit === 'player' || cell.habit === 'ally' || Math.hypot(cell.x - cloud.x, cell.y - cloud.y) > cloud.size) continue
        this.drain(cell, cloud.power * STEP, this.player)
        this.poison(cell, cloud.venom, this.player)
        cell.speed *= 0.94
      }
    }
  }

  /** Stay near a new species for a moment to study it. */
  private observe() {
    const { studied } = getGame()
    const { player } = this
    let nearest: Cell | null = null
    let best = 3.4 + player.stats.sight * 0.35
    for (const cell of this.cells) {
      if (cell.dead || cell.species < 0 || studied.includes(cell.species)) continue
      const distance = Math.hypot(cell.x - player.x, cell.y - player.y) - cell.scale
      if (distance < best) {
        nearest = cell
        best = distance
      }
    }
    if (!nearest || player.dead || this.rising) {
      this.study = null
      return
    }
    if (this.study?.cell !== nearest) this.study = { cell: nearest, done: 0 }
    this.study.done += STEP * (0.35 + 0.1 * player.stats.sight)
    if (this.study.done >= 1) this.learn(nearest.species)
  }

  private learn(species: number) {
    const game = getGame()
    if (game.mode !== 'play' || species < 0 || game.studied.includes(species)) return
    setGame({ studied: [...game.studied, species], dna: game.dna + 3 })
    announce('species', String(species))
    play('scan')
    this.study = null
  }

  private think(cell: Cell) {
    if (cell.habit === 'ally') {
      const foe = this.cells.find((c) => !c.dead && !friends(c, cell) && c.species >= 0 && (c.focus === this.player || this.player.focus === c) && Math.hypot(c.x - cell.x, c.y - cell.y) < 6)
      cell.focus = foe ?? null
      const side = cell.id % 2 ? 1 : -1
      cell.goal = foe ? { x: foe.x, y: foe.y } : { x: this.player.x - Math.cos(this.player.heading) * 1.1, y: this.player.y + side * 0.9 }
      cell.mood = foe || Math.hypot(cell.goal.x - cell.x, cell.goal.y - cell.y) > 1.4 ? 'chase' : 'wander'
      return
    }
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
        const distance = Math.hypot(other.x - cell.x, other.y - cell.y) / (other === this.player ? (1 + other.stats.lure * 0.25) * (hasTrait('quiet') ? 0.6 : 1) : 1)
        const prey = cell.habit === 'hunter' && other.scale < cell.scale * 1.15 && other.design !== cell.design
        const threat = other.stats.bite > 5 && other.habit !== 'ally' && other.scale > cell.scale * 1.15 && other.habit !== 'grazer'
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
      const flow = this.wonders.flow(f.x, f.y, this.time)
      f.x += (f.vx + flow.x * 0.8) * STEP
      f.y += (f.vy + flow.y * 0.8) * STEP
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
          const pull = mouth.pull && f.kind === 'plant' ? mouth.pull : 0.5
          if (cell === this.player && distance < reach + pull) {
            const strength = pull > 0.5 ? 0.11 : 0.5
            f.vx += (dx - dy * (pull > 0.5 ? 0.7 : 0)) * strength
            f.vy += (dy + dx * (pull > 0.5 ? 0.7 : 0)) * strength
          }
          if (distance > reach) return true
          if (cell === this.player) this.nourish(1, f.kind === 'meat' ? 0.24 : 0.17, f.x, f.y)
          else if (cell.habit === 'ally') this.nourish(0.5, 0.1, f.x, f.y)
          return false
        })
      }
    }
  }

  nourish(growth: number, dna: number, x: number, y: number) {
    const gut = hasTrait('gut')
    this.player.health = Math.min(this.maxHealth(this.player), this.player.health + (gut ? 5 : 2.5))
    this.pop('eat', x, y)
    play('eat')
    if (this.rising || getGame().mode !== 'play') return
    setGame({ dna: getGame().dna + dna * this.player.stats.thrift })
    this.grow(growth * (gut ? 1.15 : 1))
  }

  grow(amount: number) {
    if (this.rising || getGame().mode !== 'play') return
    const { growth, layer, mutations } = getGame()
    const { need } = LAYERS[layer]
    const next = Math.min(need, growth + amount)
    setGame({ growth: next })
    // Mutations are random, but they come along as you grow.
    if (mutations < 2 && next > need * (mutations ? 0.72 : 0.28)) {
      const id = mutate()
      if (id) {
        announce('mutation', id)
        play('gene')
      }
    }
    if (next >= need) this.startRise()
  }

  private fight() {
    for (const a of this.cells) {
      if (a.dead || this.time < a.stunUntil) continue
      for (const b of this.cells) {
        if (a === b || b.dead || friends(a, b) || Math.hypot(a.x - b.x, a.y - b.y) > (a.scale + b.scale) * 2.6) continue
        if (a.species >= 0 && a.species === b.species) continue
        const ours = a.habit === 'player' || a.habit === 'ally'

        if (this.time > a.biteAt && (ours || a.focus === b || b.focus === a)) {
          for (const mouth of a.stats.mouths) {
            const at = this.toWorld(a, mouth.x, mouth.y)
            if (!mouth.meat || this.gap(b, at.x, at.y) > mouth.reach * a.scale) continue
            const swallowed = b.scale < a.scale * 0.5 && b.habit !== 'player'
            const ratio = Math.min(2, a.scale / b.scale)
            const dealt = swallowed ? 999 : mouth.bite * ratio * a.fierce
            a.biteAt = this.time + 0.5
            a.health = Math.min(this.maxHealth(a), a.health + Math.min(dealt, 30) * mouth.leech)
            if (a === this.player) a.focus = b
            this.damage(b, dealt, a, mouth)
            if (b.stats.jolt) a.stunUntil = this.time + b.stats.jolt
            if (a === this.player) play('bite')
            break
          }
        }
        for (const spike of a.stats.spikes) {
          const at = this.toWorld(a, spike.x, spike.y)
          if (b.hurt < 0.2 && this.gap(b, at.x, at.y) < 0.04) this.damage(b, spike.power * Math.min(1.6, a.scale / b.scale), a, spike)
        }
      }
    }
  }

  private damage(cell: Cell, amount: number, by: Cell, effects?: Effects) {
    if (cell.dead) return
    cell.health -= amount / (1 + cell.stats.guard)
    cell.hurt = 1
    if (effects) {
      this.poison(cell, effects.venom, by)
      if (effects.shock) cell.stunUntil = this.time + effects.shock * (cell.elite ? 0.5 : 1)
    }
    const dx = cell.x - by.x
    const dy = cell.y - by.y
    const d = Math.hypot(dx, dy) || 1
    const push = 3.2 * Math.min(1.5, by.scale / cell.scale)
    cell.body.setLinvel({ x: (dx / d) * push, y: (dy / d) * push, z: 0 }, true)
    this.pop('hit', cell.x - (dx / d) * 0.3, cell.y - (dy / d) * 0.3)
    if (cell === this.player) {
      play('hurt')
      this.shake = Math.max(this.shake, 0.7)
    } else if (!cell.elite && (cell.habit === 'grazer' || cell.scale < by.scale)) {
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
      this.damage(by, cell.stats.sting, cell, cell.stats.stingEffects)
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
    } else if (by.habit === 'player' || by.habit === 'ally') {
      const worth = cell.elite ? 15 : Math.max(0.5, Math.min(5, (cell.scale / this.player.scale) * 2.6 - 0.4))
      setGame({ dna: getGame().dna + worth })
      this.learn(cell.species)
      this.shake = Math.max(this.shake, cell.elite ? 1 : 0.3)
      this.grow(cell.elite ? 6 : 0)
      // Sometimes a beaten creature's genes can be soaked up. Giants always carry some.
      const carried = [...cell.design.parts.flatMap((p) => [p.type, ...p.genes]), ...cell.design.insides].filter(
        (id): id is NonNullable<typeof id> => !!id && !has(id) && !this.genes.some((g) => g.unlocks === id),
      )
      if (carried.length && this.genes.length < 3 && (cell.elite || Math.random() < 0.16)) {
        this.genes.push({ id: this.ids++, x: cell.x, y: cell.y, unlocks: carried[Math.floor(Math.random() * carried.length)] })
        this.version++
      }
    }
  }

  /** Genes from another creature can be soaked up, along with the part they make. */
  private collectGenes() {
    if (this.player.dead || getGame().mode !== 'play') return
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
      absorb(gene.unlocks)
      announce('gene', gene.unlocks)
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
    const final = getGame().growth >= LAYERS[LAYERS.length - 1].need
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
        if (cell.habit === 'ally') {
          pull(cell)
          cell.body.setTranslation({ x: cell.x, y: cell.y, z: 0 }, true)
          continue
        }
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
        this.player.venomUntil = 0
        for (const cell of this.cells) {
          cell.calmUntil = this.time + 4
          if (cell !== this.player && cell.habit !== 'ally' && Math.hypot(cell.x - this.player.x, cell.y - this.player.y) < 5) cell.dead = true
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
