import RAPIER from '@dimforge/rapier3d-compat'
import type { Design } from '../creature/design'
import { hullOf, statsOf, type Effects, type Stats } from '../creature/stats'
import type { Habit } from '../creature/random'
import { play, tension } from '../game/audio'
import { announce } from '../game/news'
import { boostsOf } from '../game/boosts'
import { DEEDS, DEEDS_NEEDED, absorb, count, enterLayer, finish, getGame, has, hasTrait, mutate, pendingTurn, remark, setGame, type Deed } from '../game/store'
import { HARDNESS, getSettings } from '../game/settings'
import { TREE, isOpen, pressure } from '../game/tree'
import { LAYERS, RISE_SCALE, SPURTS, deedGoal, eliteOf, outgrownAt, speciesIn, spurtsDone } from './layers'
import { Calls } from './calls'
import { giantTrick } from './giants'
import { Tides } from './tides'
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
  /** When it last swallowed something, for the lump in its body. */
  gulpAt: number
  /** Two cells after a split: when it happened, for the picture. */
  bornAt: number
  /** The other half of a split. It goes its own way. */
  sister: boolean
  /** A giant's trick: warning sign from 0 to 1, and its clocks. */
  tell: number
  trickAt: number
  /** The last trick that left it dizzy, so that each one counts once. */
  dizzyAt: number
  windUntil: number
  lungeUntil: number
  /** Lunges at the player that missed in this chase. */
  misses: number
  /** How far it has faded out of sight, 0 to 1. */
  fade: number
  /** Young ones it has shed so far. */
  shed: number
  shut: boolean
  /** Extra push from a giant breathing in. */
  tug: { x: number; y: number }
  was?: Place
}

/** Where something was one step ago. The view blends from there, so motion stays even at any frame rate. */
export interface Place {
  x: number
  y: number
  heading: number
}

export interface Food {
  id: number
  kind: 'plant' | 'meat' | 'dna'
  x: number
  y: number
  vx: number
  vy: number
  size: number
  /** Came out of a vent. */
  warm?: boolean
  /** How many bites it is worth, or how much DNA it holds. */
  value: number
  /** A tiny green swimmer: the flock it belongs to, and where it is heading. */
  swims?: { flock: number; heading: number }
  /** Falls slowly, like marine snow. */
  sinks?: boolean
  was?: Place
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

/** A sleeping cyst. Dash into it three times and it cracks open. */
export interface Pod {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  size: number
  hits: number
  hitAt: number
  was?: Place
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
  kind: 'eat' | 'hit' | 'burst' | 'gene' | 'spark' | 'call' | 'bubble' | 'alert'
  size: number
  at: number
}

const STEP = 1 / 60
const CLOUD_SECONDS = 4.5
// Enough to always see somebody, with open water between them.
const CELLS = 19
const FOOD = 78
const ROCKS = 5
const PODS = 2
/** New things turn up just past the edge of the screen, and leave when they are this far away. */
const EDGE = { x: 9.4, y: 6.2 }
const FAR = { x: 14.5, y: 10.4 }
/** How far back the camera sits. */
export const CAMERA = 10.6
/** Anything this much smaller than you goes down in one gulp. */
const GULP = 0.62
/** Creatures larger than the player that may be around at the same time, by habit. */
const MOST_BIG = { hunter: 2, grazer: 3 }
/**
 * How one hunter goes after the player: it closes in, shivers for a moment, then
 * lunges in a straight line. A miss leaves it dizzy, and after two it gives up.
 */
const HUNT = { reach: 2.7, warn: 0.6, lunge: 0.5, dizzy: 1.9, tries: 2, seconds: 11, lose: 8.4, rest: 6, every: 15, least: 0.3, most: 0.5 }
/** Cells pass through each other in physics, and are eased apart instead. Rocks stay solid. */
const SOFT = (2 << 16) | 1
const SPURT_SECONDS = 1.5
/** Bites in a row that start a feast, how long it lasts, and how long before the next. */
const FEAST = { bites: 18, gap: 1.5, seconds: 6, rest: 8 }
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
  pods: Pod[] = []
  /** Growth spurts done in this layer. */
  stage = spurtsDone(getGame().layer, getGame().growth)
  /** Counts up from 0 to 1 during a spurt. */
  spurting = 0
  /** Bites in a row, and until when the feast they start goes on. */
  streak = 0
  feastUntil = -99
  private lastBite = -9
  /** After a chase, all hunters leave the player alone until then. */
  private peaceUntil = 0
  /** When the next hunter comes looking, if none has found the player by then. */
  private huntAt = 14
  /** The world holds its breath for a moment when a big hit lands. */
  private freeze = 0
  /** A nudge for the camera, from 0 to 1. */
  kick = 0
  /** How much of a layer the current rise still has to cover. */
  private riseShare = 1
  wonders = new Wonders()
  tides = new Tides()
  calls = new Calls()
  /** True while the player rests against a rock with a sucker. */
  resting = false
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
  /** What the player's drinking mouth holds on to. */
  held: { cell: Cell; until: number } | null = null
  private holdAt = 0
  private giantAt = 0
  private twinAt = 0
  private greenRest = 0

  constructor() {
    this.player = this.spawn(getGame().design, 'player', this.playerScale(), 0, 0)
    this.fill(true)
  }

  private playerScale() {
    const { layer, growth } = getGame()
    const share = Math.max(0, Math.min(1, (growth / LAYERS[layer].need) * SPURTS - this.stage))
    return 0.5 + 0.13 * share
  }

  spawn(design: Design, habit: Cell['habit'], scale: number, x: number, y: number, species = -1): Cell {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, 0).enabledTranslations(true, true, false).lockRotations(),
    )
    const stats = statsOf(design)
    const adapt = pressure(getGame().owned)
    const rival = habit === 'hunter' ? 1 : habit === 'grazer' ? 0.4 : 0
    const cell: Cell = {
      id: this.ids++, design, stats, habit, body,
      collider: this.world.createCollider(RAPIER.ColliderDesc.capsule(1, 1).setCollisionGroups(SOFT).setFriction(0), body),
      x, y, scale, heading: Math.random() * 6.28, up: 1, health: 0, speed: 0, hurt: 0,
      biteAt: 0, stingAt: 0, goal: { x, y }, thinkAt: 0, focus: null, mood: 'wander', calmUntil: 0,
      species, elite: false, venom: 0, venomUntil: 0, venomBy: null, stunUntil: 0,
      tough: 1 + 0.07 * adapt.fight * rival, quick: 1 + 0.025 * adapt.move * rival, fierce: 1 + 0.05 * (adapt.feed + adapt.live * 0.5) * rival,
      dead: false, gulpAt: -9, bornAt: -9, sister: false, tell: 0, trickAt: this.time + 2, dizzyAt: -9, windUntil: 0, lungeUntil: 0, misses: 0, fade: 0, shed: 0, shut: false, tug: { x: 0, y: 0 },
    }
    cell.health = this.maxHealth(cell)
    this.fit(cell)
    this.cells.push(cell)
    this.version++
    return cell
  }

  maxHealth(cell: Cell) {
    if (cell.habit === 'player') return cell.stats.health * boostsOf(getGame()).health
    return cell.stats.health * (cell.scale / 0.5) ** 1.5 * (cell.habit === 'ally' ? 1.2 : 0.75) * cell.tough * (cell.elite ? 1.3 : 1)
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
      if (cell.habit !== 'ally' || cell.species >= 0 || cell.sister) continue
      cell.design = design
      cell.stats = this.player.stats
      this.fit(cell)
    }
    this.player.health = this.maxHealth(this.player)
    this.fit(this.player)
    this.version++
  }

  /** A cell that has changed divides. One half is you. The other swims off in the old shape. */
  divide(old: Design) {
    const { player } = this
    if (player.dead || this.rising) return
    const side = player.heading + Math.PI / 2
    const sister = this.spawn(old, 'ally', player.scale * 0.95, player.x + Math.cos(side) * 0.3, player.y + Math.sin(side) * 0.3)
    sister.sister = true
    sister.heading = player.heading
    sister.bornAt = player.bornAt = this.time
    sister.goal = { x: player.x + Math.cos(side) * 40, y: player.y + Math.sin(side) * 40 }
    this.pop('gene', player.x, player.y, 3)
    play('divide')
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

  /** Layers climbed so far, spurts included. */
  get depth() {
    return getGame().layer + this.stage / SPURTS
  }

  get feasting() {
    return this.time < this.feastUntil
  }

  private place(initial: boolean, size = 0) {
    const angle = Math.random() * Math.PI * 2
    const far = initial ? between(0.45, 1.3) : between(1.05, 1.32)
    return { x: this.player.x + Math.cos(angle) * (EDGE.x * far + size), y: this.player.y + Math.sin(angle) * (EDGE.y * far + size) }
  }

  private fill(initial = false) {
    const kinds = speciesIn(this.depth, 0.2)
    const others = this.cells.filter((c) => c.habit !== 'player' && c.habit !== 'ally').length
    if (others < CELLS) {
      const big = (habit: Cell['habit']) => this.cells.filter((c) => c.habit === habit && !c.elite && c.scale > this.player.scale * 1.1).length
      const full = { hunter: big('hunter') >= MOST_BIG.hunter, grazer: big('grazer') >= MOST_BIG.grazer }
      const pool = kinds.filter((k) => !full[k.habit] || k.scale * 0.5 < this.player.scale)
      const kind = pool[Math.floor(Math.random() * pool.length)]
      const at = this.place(initial, kind.scale)
      this.spawn(kind.design, kind.habit, kind.scale * 0.5 * between(0.88, 1.12), at.x, at.y, kind.index)
    }
    if (this.food.length < FOOD) {
      const at = this.place(initial)
      if (Math.random() < 0.3) this.flock(at.x, at.y)
      else {
        // A patch with one fat bite in the middle.
        const count = 5 + Math.floor(Math.random() * 6)
        const kind = Math.random() < 0.72 ? 'plant' : 'meat'
        for (let i = 0; i < count; i++) this.drop(kind, at.x + between(-1, 1), at.y + between(-1, 1), 0.3, i ? 1 : 3)
      }
    }
    if (this.rocks.length < ROCKS) {
      const at = this.place(initial)
      const size = between(0.7, 1.7)
      if (this.rocks.every((r) => Math.hypot(r.x - at.x, r.y - at.y) > r.size + size + 2)) {
        this.addRock(at.x, at.y, size)
      }
    }
    if (!initial && this.pods.length < PODS && Math.random() < 0.004) {
      const at = this.place(false)
      this.pods.push({ id: this.ids++, ...at, vx: 0, vy: 0, size: between(0.42, 0.62), hits: 0, hitAt: -9 })
      this.version++
    }
    if (!initial) this.special()
    if (initial && (this.cells.length <= CELLS || this.food.length < FOOD)) this.fill(true)
  }

  addRock(x: number, y: number, size: number) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0))
    this.rocks.push({ id: this.ids++, x, y, size, layer: getGame().layer, body, collider: this.world.createCollider(RAPIER.ColliderDesc.ball(size * 0.86).setFriction(0), body) })
    this.version++
  }

  /** The layer's giant, and the player's daughters. */
  private special() {
    const { layer, growth } = getGame()
    if (this.rising || this.player.dead) return
    // It stays around until it is beaten once.
    if (getGame().deeds.giant < 1 && this.time > this.giantAt && growth > LAYERS[layer].need * 0.2 && !this.cells.some((c) => c.elite)) {
      this.giantAt = this.time + 25
      const kind = eliteOf(layer)
      const at = this.place(false, 1)
      const giant = this.spawn(kind.design, 'hunter', this.player.scale * 1.75, at.x, at.y, kind.index)
      giant.elite = true
      giant.health = this.maxHealth(giant)
      announce('giant', String(kind.index))
    }
    this.send()
    const wanted = Number(hasTrait('twin1')) + Number(hasTrait('twin2')) + boostsOf(getGame()).daughters
    if (this.time > this.twinAt && this.cells.filter((c) => c.habit === 'ally' && c.species < 0 && !c.sister).length < wanted) {
      this.twinAt = this.time + 12
      this.spawn(this.player.design, 'ally', this.player.scale * 0.6, this.player.x - 1, this.player.y - 0.6)
    }
  }

  /** Long quiet spells end with a hunter picking up the player's trail. */
  private send() {
    const { player, time } = this
    if (time < this.huntAt || time < this.peaceUntil || getGame().mode !== 'play' || this.tides.now?.kind === 'calm') return
    const fits = (scale: number) => scale > player.scale * 0.95 && scale < player.scale * 2.2
    if (this.cells.some((c) => c.focus === player && c.mood === 'chase')) return
    this.huntAt = time + HUNT.every
    const { friends: pals } = getGame()
    // It comes from ahead, where the player can see it.
    const side = Math.abs(player.body.linvel().x) > 0.6 ? Math.sign(player.body.linvel().x) : Math.random() < 0.5 ? -1 : 1
    const ahead = (x: number) => (x - player.x) * side > 1
    let hunter = this.cells.find((c) => c.habit === 'hunter' && !c.elite && !c.dead && fits(c.scale) && !pals.includes(c.species) && Math.hypot(c.x - player.x, c.y - player.y) < HUNT.lose && ahead(c.x))
    if (!hunter) {
      const kinds = speciesIn(this.depth).filter((k) => k.habit === 'hunter' && fits(k.scale * 0.5) && !pals.includes(k.index))
      const kind = kinds[Math.floor(Math.random() * kinds.length)]
      if (!kind) return
      hunter = this.spawn(kind.design, 'hunter', kind.scale * 0.5, player.x + side * 7.6, player.y + between(-1.5, 1.5), kind.index)
    }
    hunter.focus = player
    hunter.mood = 'chase'
    hunter.misses = 0
    hunter.thinkAt = time + HUNT.seconds
  }

  /** Little green swimmers that keep together and dart away. */
  private flock(x: number, y: number) {
    const flock = this.ids++
    const heading = Math.random() * 6.28
    for (let i = 0; i < 8; i++) this.drop('plant', x + between(-0.9, 0.9), y + between(-0.7, 0.7), 0, 2).swims = { flock, heading }
  }

  drop(kind: Food['kind'], x: number, y: number, push: number, value = 1) {
    const angle = Math.random() * 6.28
    const f: Food = { id: this.ids++, kind, x, y, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push, size: between(0.8, 1.2) * (kind === 'dna' ? 1 : value > 2 ? 1.75 : 1), value }
    this.food.push(f)
    return f
  }

  pop(kind: Pop['kind'], x: number, y: number, size = 1) {
    this.pops.push({ id: this.ids++, kind, x, y, size, at: this.time })
    if (this.pops.length > 90) this.pops.shift()
  }

  dash() {
    if (this.dashReady < 1 || this.player.dead || this.rising) return
    const { player } = this
    this.dashing = 0.3 + 0.1 * Math.min(4, player.stats.glide)
    this.dashReady = 0
    count('dash')
    play('dash')
    this.kick = 1
    if (!player.stats.jet) return
    // The jet throws back whatever is close behind.
    const x = Math.cos(player.heading)
    const y = Math.sin(player.heading)
    this.pop('spark', player.x - x * 0.9, player.y - y * 0.9, 2 + player.stats.jet)
    for (const cell of this.cells) {
      const dx = cell.x - player.x
      const dy = cell.y - player.y
      const distance = Math.hypot(dx, dy)
      if (cell === player || cell.habit === 'ally' || distance > 3.4 || (dx * x + dy * y) / (distance || 1) > -0.2) continue
      const push = (4 + 5 * player.stats.jet) * Math.min(1.4, player.scale / cell.scale)
      cell.body.setLinvel({ x: -x * push, y: -y * push, z: 0 }, true)
      cell.hurt = 1
      cell.stunUntil = Math.max(cell.stunUntil, this.time + 0.5)
    }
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

  /** Moves a deed along. Two of three open the way up. */
  achieve(deed: Deed, by = 1) {
    const { deeds, layer, mode, dna } = getGame()
    const goal = deedGoal(layer, deed)
    if (mode !== 'play' || this.rising || deeds[deed] >= goal) return
    const next = Math.min(goal, deeds[deed] + by)
    setGame({ deeds: { ...deeds, [deed]: next } })
    if (next < goal) return
    setGame({ dna: dna + 6 + layer * 2 })
    remark('deed', deed)
    announce('deed', deed)
    play('deed')
    this.tryRise()
  }

  private tryRise() {
    const { layer, growth, deeds } = getGame()
    const done = DEEDS.filter((deed) => deeds[deed] >= deedGoal(layer, deed)).length
    if (!this.rising && growth >= LAYERS[layer].need && done >= DEEDS_NEEDED) this.startRise()
  }

  /** Moves the world on by real time, in small fixed steps. */
  advance(seconds: number) {
    const held = Math.min(this.freeze, seconds)
    this.freeze -= held
    this.rest = Math.min(0.1, this.rest + seconds - held * 0.92)
    while (this.rest >= STEP) {
      this.rest -= STEP
      if (this.rest < STEP) this.remember()
      this.step()
    }
  }

  private remember() {
    const { guest, passer } = this.tides
    const keep = (thing: { x: number; y: number; heading?: number; was?: Place }) => {
      thing.was ??= { x: 0, y: 0, heading: 0 }
      thing.was.x = thing.x
      thing.was.y = thing.y
      thing.was.heading = thing.heading ?? 0
    }
    this.cells.forEach(keep)
    this.food.forEach(keep)
    this.genes.forEach(keep)
    this.rocks.forEach(keep)
    this.pods.forEach(keep)
    this.wonders.viruses.forEach(keep)
    if (guest) keep(guest)
    if (passer) keep(passer)
  }

  /** Where to draw something right now, between the last two steps. */
  seen(thing: { x: number; y: number; heading?: number; was?: Place }): Place {
    const { x, y, heading = 0, was } = thing
    // Something that jumped, such as a cell that starts over, is simply drawn in its new place.
    if (!was || Math.abs(x - was.x) + Math.abs(y - was.y) > 1.5) return { x, y, heading }
    const blend = Math.min(1, this.rest / STEP)
    return { x: was.x + (x - was.x) * blend, y: was.y + (y - was.y) * blend, heading: was.heading + wrap(heading - was.heading) * blend }
  }

  /** The time to draw, which runs evenly at any frame rate. */
  get now() {
    return this.time - STEP + this.rest
  }

  step() {
    this.time += STEP
    this.dashing = Math.max(0, this.dashing - STEP)
    this.dashReady = Math.min(1, this.dashReady + (STEP / 1.5) * this.player.stats.dash * boostsOf(getGame()).dash)
    this.cloudReady = Math.min(1, this.cloudReady + STEP / 7)
    this.shake = Math.max(0, this.shake - STEP * 2.2)
    this.kick = Math.max(0, this.kick - STEP * 3)
    tension.joy = this.feasting ? 1 : this.time - this.lastBite < FEAST.gap ? Math.min(0.8, this.streak / FEAST.bites) : 0
    if (this.rising) this.rise()
    if (this.spurting) this.spurt()

    for (const cell of this.cells) this.move(cell)
    this.world.step()
    for (const cell of this.cells) {
      const at = cell.body.translation()
      cell.x = at.x
      cell.y = at.y
    }
    this.feed()
    this.gather()
    this.crack()
    this.trail()
    this.wonders.step(this, STEP)
    this.calls.step(this, STEP)
    this.tides.step(this, STEP)
    this.settle()
    this.part()
    this.reel()
    this.choke()
    this.observe()
    if (!this.rising) this.fight()
    this.hold()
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
      if (cell.elite && !this.rising) giantTrick(this, cell, STEP)
      dx = cell.goal.x - cell.x
      dy = cell.goal.y - cell.y
      effort = cell.mood === 'wander' ? 0.45 : 1
      // Friends ease into their place beside you.
      if (cell.habit === 'ally' && !cell.focus && !cell.sister) effort = Math.min(1, Math.hypot(dx, dy) / 1.6)
    }

    if (Math.hypot(dx, dy) > (isPlayer ? 0.05 : 0.25)) {
      const turn = wrap(Math.atan2(dy, dx) - cell.heading)
      const most = cell.stats.turn * (isPlayer ? 1.5 : 0.8) * STEP
      // Turns ease out, so the body settles instead of snapping into line.
      const ease = turn * (isPlayer ? 0.28 : 0.16)
      cell.heading = wrap(cell.heading + Math.max(-most, Math.min(most, ease)))
      // Swim gently until facing the right way.
      effort *= 0.35 + 0.65 * Math.max(0, Math.cos(turn))
    }
    const facing = Math.cos(cell.heading)
    if (Math.abs(facing) > 0.15) cell.up += (Math.sign(facing) - cell.up) * 0.12

    const stunned = this.time < cell.stunUntil || cell.shut || this.time < cell.windUntil
    const zoom = (isPlayer && this.time < this.zoomUntil ? 1.35 : 1) * (isPlayer && this.feasting ? 1.3 : 1)
    const boosts = boostsOf(getGame())
    const pace = isPlayer ? (this.dashing > 0 ? 2.5 + 0.45 * Math.min(2, cell.stats.jet) : 1) * boosts.speed : cell.habit === 'ally' ? 1.15 : (this.time < cell.lungeUntil ? 2.5 : 0.62) * cell.quick
    const hunting = !isPlayer && !cell.elite && cell.mood === 'chase' && cell.focus === this.player
    // Floats help on the way up. Viruses hanging on slow you down.
    const lift = Math.sin(cell.heading) * cell.stats.lift * 0.45
    const load = isPlayer ? Math.max(0.55, 1 - this.wonders.gripping * 0.06) : 1
    const target = stunned ? 0 : (cell.stats.speed * (1 + Math.max(-0.2, lift)) * effort * pace * zoom * load) * (isPlayer ? 1.05 : 0.8 + 0.4 * Math.min(1, cell.scale))
    // Hunters keep up with the player's own body, so that every build can be caught, and can get away.
    const legs = this.player.stats.speed * boosts.speed
    const chase = stunned ? 0 : this.time < cell.lungeUntil ? Math.max(8.2, legs * 2.3) : Math.max(legs * 0.7, Math.min(legs * 0.92, target)) * effort
    // Thick water: speed follows effort almost at once, with no coasting.
    cell.speed += ((hunting ? chase : target) - cell.speed) * 0.2
    const knock = cell.body.linvel()
    const keep = cell.hurt > 0.5 ? 0.85 : 0.1
    const flow = isPlayer && this.resting ? { x: 0, y: 0 } : { ...this.wonders.flow(cell.x, cell.y, this.time) }
    flow.x += cell.tug.x
    flow.y += cell.tug.y
    cell.tug = { x: 0, y: 0 }
    cell.body.setLinvel({
      x: (Math.cos(cell.heading) * cell.speed + flow.x) * (1 - keep) + knock.x * keep,
      y: (Math.sin(cell.heading) * cell.speed + flow.y) * (1 - keep) + knock.y * keep,
      z: 0,
    }, true)
    const half = cell.heading / 2
    cell.body.setRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }, true)

    cell.hurt = Math.max(0, cell.hurt - STEP * 2.6)
    if (this.time < cell.venomUntil) this.drain(cell, cell.venom * STEP * (isPlayer ? boosts.sickness : 1), cell.venomBy)
    const bright = getGame().layer * 0.25
    const rest = isPlayer && this.resting ? 2 + 3 * cell.stats.grip : 0
    if (!cell.dead) cell.health = Math.min(this.maxHealth(cell), cell.health + (cell.stats.heal * 0.6 + cell.stats.light * bright + rest) * STEP)
  }

  /** Eases overlapping bodies apart. Bigger ones give way less, and nobody can wall the player in. */
  private part() {
    for (let i = 0; i < this.cells.length; i++) {
      const a = this.cells[i]
      if (a.dead) continue
      for (let k = i + 1; k < this.cells.length; k++) {
        const b = this.cells[k]
        if (b.dead || this.held?.cell === b) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 0.01
        if (d > (a.scale + b.scale) * 1.6) continue
        const deep = hullOf(a.design).radius * a.scale - this.gap(b, a.x, a.y)
        if (deep <= 0) continue
        const push = Math.min(3.4, deep * 7)
        const share = b.scale ** 2 / (a.scale ** 2 + b.scale ** 2)
        const mine = a === this.player ? (this.dashing > 0 ? 0 : share * 0.4) : share
        a.tug = { x: a.tug.x - (dx / d) * push * mine, y: a.tug.y - (dy / d) * push * mine }
        b.tug = { x: b.tug.x + (dx / d) * push * (1 - mine), y: b.tug.y + (dy / d) * push * (1 - mine) }
      }
    }
  }

  /** With a sucker, a player that slows down beside a rock holds on to it. Green guests grow by themselves. */
  private settle() {
    const { player } = this
    const still = Math.hypot(this.steer.x, this.steer.y) < 0.45
    this.resting = !player.dead && player.stats.grip > 0 && still && this.rocks.some((rock) => this.gap(player, rock.x, rock.y) < rock.size * 0.86 + 0.45)
    const { green } = boostsOf(getGame())
    if (!green) return
    this.greenRest += STEP * green * (0.6 + getGame().layer * 0.2)
    if (this.greenRest > 0.5) {
      this.greenRest = 0
      this.grow(0.5)
    }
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
    const game = getGame()
    const { studied } = game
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
    this.study.done += STEP * (0.35 + 0.1 * player.stats.sight) * boostsOf(game).studySpeed
    if (this.study.done >= 1) this.learn(nearest.species)
  }

  learn(species: number) {
    const game = getGame()
    if (game.mode !== 'play' || species < 0 || game.studied.includes(species)) return
    setGame({ studied: [...game.studied, species], dna: game.dna + 3 * boostsOf(game).studyPay })
    count('study')
    this.achieve('study')
    announce('species', String(species))
    play('scan')
    this.study = null
  }

  private think(cell: Cell) {
    if (cell.sister) return
    if (cell.habit === 'ally') {
      const foe = this.cells.find((c) => !c.dead && !friends(c, cell) && c.species >= 0 && (c.focus === this.player || this.player.focus === c) && Math.hypot(c.x - cell.x, c.y - cell.y) < 6)
      cell.focus = foe ?? null
      const side = cell.id % 2 ? 1 : -1
      cell.goal = foe ? { x: foe.x, y: foe.y } : { x: this.player.x - Math.cos(this.player.heading) * 1.1, y: this.player.y + side * 0.9 }
      cell.mood = foe || Math.hypot(cell.goal.x - cell.x, cell.goal.y - cell.y) > 1.4 ? 'chase' : 'wander'
      return
    }
    if (cell.mood === 'chase' && cell.focus === this.player && !cell.elite) return this.hunt(cell)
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
      const sight = 2.9 + cell.stats.sight * 0.9
      let best: Cell | null = null
      let chase = false
      let nearest = sight
      const boosts = boostsOf(getGame())
      for (const other of this.cells) {
        if (other === cell || other.dead) continue
        const distance = Math.hypot(other.x - cell.x, other.y - cell.y) / (other === this.player ? (1 + other.stats.lure * 0.25) * (hasTrait('quiet') ? 0.6 : 1) * boosts.seen * (this.resting ? 0.3 : 1) : 1)
        // Horns and bluffing make the player look bigger than it is.
        const size = other === this.player ? other.scale * other.stats.bulk * boosts.bulk : other.scale
        const prey = cell.habit === 'hunter' && size < cell.scale * 1.15 && other.design !== cell.design
        const threat = other.stats.bite > 5 && other.habit !== 'ally' && size > cell.scale * 1.15 && other.habit !== 'grazer'
        // Kinds you have befriended leave you alone.
        if (other === this.player && getGame().friends.includes(cell.species)) continue
        if (prey && other === this.player && !cell.elite && (this.time < this.peaceUntil || this.cells.some((c) => c.focus === other && c.mood === 'chase'))) continue
        if ((prey || threat) && distance < nearest) {
          best = other
          nearest = distance
          chase = prey
        }
      }
      if (best) {
        cell.focus = best
        cell.mood = chase ? 'chase' : 'flee'
        cell.thinkAt = this.time + (cell.mood === 'flee' ? 2.5 : best === this.player && !cell.elite ? HUNT.seconds : 5)
        cell.misses = 0
        return
      }
    }
    if (cell.elite) {
      // The giant never strays far, so it can always be found.
      const dx = this.player.x - cell.x
      const dy = this.player.y - cell.y
      const away = Math.hypot(dx, dy)
      if (away > 26) cell.body.setTranslation({ x: this.player.x - (dx / away) * 17, y: this.player.y - (dy / away) * 17, z: 0 }, true)
      if (away > 13) {
        cell.goal = { x: cell.x + dx * 0.5, y: cell.y + dy * 0.5 }
        return
      }
    }
    if (Math.hypot(cell.goal.x - cell.x, cell.goal.y - cell.y) < 0.8 || Math.random() < 0.12) {
      const wants = cell.habit === 'hunter' ? 'meat' : 'plant'
      const bite = this.food.find((f) => f.kind === wants && Math.hypot(f.x - cell.x, f.y - cell.y) < 5)
      cell.goal = bite ? { x: bite.x, y: bite.y } : { x: cell.x + between(-6, 6), y: cell.y + between(-4, 4) }
    }
  }

  /** One hunter after the player: close in, warn, lunge, and tire. */
  private hunt(cell: Cell) {
    const { player, time } = this
    if (time < cell.stunUntil) return
    const dx = player.x - cell.x
    const dy = player.y - cell.y
    const away = Math.hypot(dx, dy)
    if (time < cell.windUntil) {
      // It aims a little ahead of you, then commits.
      const v = player.body.linvel()
      if (cell.windUntil - time > 0.12) cell.heading = Math.atan2(dy + v.y * 0.22, dx + v.x * 0.22)
      cell.goal = { x: cell.x + Math.cos(cell.heading) * 20, y: cell.y + Math.sin(cell.heading) * 20 }
      cell.tell = 1
      return
    }
    cell.tell = 0
    if (time < cell.lungeUntil) return
    if (cell.windUntil) {
      // The lunge is over, and it hit nothing.
      cell.windUntil = 0
      cell.misses++
      cell.stunUntil = time + HUNT.dizzy
      return
    }
    if (player.dead || (away > HUNT.lose && cell.thinkAt - time < HUNT.seconds - 3) || time > cell.thinkAt || cell.misses >= HUNT.tries || time < cell.calmUntil) return this.giveUp(cell)
    cell.goal = { x: player.x, y: player.y }
    if (away - cell.scale > HUNT.reach || this.rising) return
    cell.windUntil = time + HUNT.warn
    cell.lungeUntil = cell.windUntil + HUNT.lunge
    this.pop('alert', cell.x, cell.y + cell.scale * 1.1 + 0.4, 0.62)
    play('warn')
  }

  private giveUp(cell: Cell) {
    cell.mood = 'wander'
    cell.focus = null
    cell.misses = cell.tell = 0
    cell.calmUntil = this.time + 12
    cell.goal = { x: cell.x * 2 - this.player.x, y: cell.y * 2 - this.player.y }
    cell.thinkAt = this.time + 2
    this.peaceUntil = this.time + HUNT.rest
    this.huntAt = this.time + HUNT.every
  }

  private feed() {
    for (const f of this.food) {
      const flow = this.wonders.flow(f.x, f.y, this.time)
      f.x += (f.vx + flow.x * 0.8) * STEP
      f.y += (f.vy + flow.y * 0.8) * STEP
      f.vx *= 0.985
      f.vy *= 0.985
      if (f.sinks) f.vy += (-1.1 - f.vy) * 0.05
      if (f.swims) {
        const dx = f.x - this.player.x
        const dy = f.y - this.player.y
        const away = Math.hypot(dx, dy)
        const scared = away < 2 && !this.player.dead
        // They tumble along together, and scatter from you.
        const heading = scared ? Math.atan2(dy, dx) + Math.sin(f.id) * 0.7 : f.swims.heading + Math.sin(this.time * 0.6 + f.swims.flock) * 1.3 + Math.sin(this.time * 2 + f.id) * 0.5
        const speed = scared ? 2.1 : 0.7
        f.vx += (Math.cos(heading) * speed - f.vx) * 0.07
        f.vy += (Math.sin(heading) * speed - f.vy) * 0.07
      }
    }
    for (const cell of this.cells) {
      if (cell.dead) continue
      for (const mouth of cell.stats.mouths) {
        const at = this.toWorld(cell, mouth.x, mouth.y)
        const reach = mouth.reach * cell.scale + 0.2
        this.food = this.food.filter((f) => {
          if (f.kind === 'dna' || (f.kind === 'plant' ? !mouth.plants : !mouth.meat)) return true
          const dx = at.x - f.x
          const dy = at.y - f.y
          const distance = Math.hypot(dx, dy)
          const pull = Math.max(this.feasting ? 1.5 : 0.6, mouth.pull)
          if (cell === this.player && distance < reach + pull && (!mouth.sips || this.ahead(cell, at, f))) {
            // Food is carried along with you and drawn in faster the closer it gets, so it cannot swing past.
            const near = 1 - distance / (reach + pull)
            const swim = cell.body.linvel()
            const inward = (mouth.pull ? 2.2 + 3.4 * near : 1.5 + 2 * near) / distance
            const swirl = mouth.pull && !mouth.sips ? (1 - near) * 1.7 / distance : 0
            const grip = 0.1 + 0.25 * near
            f.vx += (swim.x * near + dx * inward - dy * swirl - f.vx) * grip
            f.vy += (swim.y * near + dy * inward + dx * swirl - f.vy) * grip
          }
          if (distance > reach) return true
          cell.gulpAt = this.time
          if (cell === this.player) {
            count(f.kind)
            if (f.warm) this.achieve('wonder')
            this.nourish((f.kind === 'plant' ? boostsOf(getGame()).plants : 1) * f.value, (f.kind === 'meat' ? 0.065 : 0.045) * f.value, f.x, f.y)
            this.nibble()
          }
          else if (cell.habit === 'ally') this.nourish(0.5, 0.1, f.x, f.y)
          return false
        })
      }
    }
  }

  /** Bites close together build up to a feast: faster, hungrier and richer for a few seconds. */
  private nibble(by = 1) {
    if (this.feasting || this.rising) return
    this.streak = this.time - this.lastBite < FEAST.gap ? this.streak + by : by
    this.lastBite = this.time
    if (this.streak < FEAST.bites || this.time < this.feastUntil + FEAST.rest) return
    this.streak = 0
    this.feastUntil = this.time + FEAST.seconds
    this.kick = 1
    this.pop('gene', this.player.x, this.player.y, 2.6)
    play('feast')
    announce('feast', '')
  }

  /** Loose DNA drifts to the player. */
  private gather() {
    const { player } = this
    if (player.dead) return
    this.food = this.food.filter((f) => {
      if (f.kind !== 'dna') return true
      const dx = player.x - f.x
      const dy = player.y - f.y
      const away = Math.hypot(dx, dy)
      if (away < 5) {
        f.vx += (dx / away) * 0.42
        f.vy += (dy / away) * 0.42
        f.vx *= 0.94
        f.vy *= 0.94
      }
      if (away > 0.5) return true
      if (getGame().mode === 'play') setGame({ dna: getGame().dna + f.value })
      this.pop('spark', f.x, f.y, 0.6)
      play('bit')
      return false
    })
  }

  private shower(x: number, y: number, dna: number, most = 7) {
    const bits = Math.max(1, Math.min(most, Math.round(dna)))
    for (let i = 0; i < bits; i++) this.drop('dna', x + between(-0.3, 0.3), y + between(-0.3, 0.3), 3.4, dna / bits)
  }

  /** Cysts bob about, and crack a little more with each dash that hits them. */
  private crack() {
    const { player } = this
    this.pods = this.pods.filter((pod) => {
      pod.x += pod.vx * STEP
      pod.y += (pod.vy + Math.sin(this.time + pod.id) * 0.12) * STEP
      pod.vx *= 0.95
      pod.vy *= 0.95
      const dx = pod.x - player.x
      const dy = pod.y - player.y
      const away = Math.hypot(dx, dy) || 1
      if (player.dead || this.rising || away > pod.size + player.scale * 0.95) return true
      const hit = this.dashing > 0 && this.time > pod.hitAt + 0.35
      const push = hit ? 5 : 0.6
      pod.vx += (dx / away) * push
      pod.vy += (dy / away) * push
      if (!hit) return true
      pod.hits++
      pod.hitAt = this.time
      this.dashing = 0
      this.jolt(0.07, 0.45)
      this.pop('burst', pod.x, pod.y, pod.size * 1.4)
      play('crack', pod.hits)
      if (pod.hits < 3) return true
      this.open(pod)
      this.version++
      return false
    })
  }

  /** What was asleep inside: a gene, a meal, DNA, or somebody hungry. */
  private open({ x, y }: Pod) {
    const first = !getGame().tally.pod
    count('pod')
    play('open')
    this.pop('gene', x, y, 2)
    const waiting = TREE.filter((n) => isOpen(n, getGame().owned) && n.cost < 60 && !this.genes.some((g) => g.unlocks === n.id))
    const luck = first ? 0 : Math.random()
    if (luck < 0.3 && waiting.length) this.genes.push({ id: this.ids++, x, y, unlocks: waiting[Math.floor(Math.random() * waiting.length)].id })
    else if (luck < 0.55) this.shower(x, y, 6 + getGame().layer)
    else if (luck < 0.85) for (let i = 0; i < 16; i++) this.drop(i % 2 ? 'plant' : 'meat', x, y, 2.6, i % 5 ? 1 : 3)
    else {
      const kinds = speciesIn(this.depth).filter((k) => k.habit === 'hunter' && k.scale * 0.5 < this.player.scale * 1.05)
      const kind = kinds[kinds.length - 1]
      if (kind) {
        const cell = this.spawn(kind.design, 'hunter', kind.scale * 0.5, x, y, kind.index)
        cell.bornAt = this.time
        cell.mood = 'chase'
        cell.focus = this.player
        cell.thinkAt = this.time + 5
      }
      this.shower(x, y, 3)
    }
    this.version++
  }

  /** Bubbles stream off anyone in a hurry. */
  private trail() {
    if (Math.floor(this.time * 7) === Math.floor((this.time - STEP) * 7)) return
    for (const cell of this.cells) {
      if (cell.dead || cell.speed < 2.4 || Math.random() < 0.35 || (cell !== this.player && cell.mood === 'wander')) continue
      const at = this.toWorld(cell, -cell.design.body.length * between(0.4, 0.8), between(-0.5, 0.5))
      this.pop('bubble', at.x, at.y, between(0.05, 0.13) * (cell === this.player && (this.dashing > 0 || this.feasting) ? 1.7 : 1))
    }
  }

  private jolt(freeze: number, shake: number) {
    if (getSettings().shake) this.freeze = Math.max(this.freeze, freeze)
    this.shake = Math.max(this.shake, shake)
    this.kick = Math.max(this.kick, 0.6)
  }

  /** Whether something lies in front of a mouth. */
  private ahead(cell: Cell, at: { x: number; y: number }, thing: { x: number; y: number }) {
    const dx = thing.x - at.x
    const dy = thing.y - at.y
    return dx * Math.cos(cell.heading) + dy * Math.sin(cell.heading) > 0.45 * Math.hypot(dx, dy) - 0.15
  }

  /** A drinking mouth stays on living prey until it is empty, breaks free, or you dash away. */
  private hold() {
    const { held, player } = this
    if (!held) return
    const mouth = player.stats.mouths.find((m) => m.sips)
    const { cell } = held
    if (!mouth || cell.dead || player.dead || this.rising || this.dashing > 0 || this.time > held.until) {
      this.held = null
      this.holdAt = this.time + 0.8
      return
    }
    const at = this.toWorld(player, mouth.x, mouth.y)
    const gap = this.gap(cell, at.x, at.y)
    if (gap > 1.1) {
      this.held = null
      return
    }
    const dx = at.x - cell.x
    const dy = at.y - cell.y
    const d = Math.hypot(dx, dy) || 1
    // Big prey is hard to drag, so you are pulled along with it instead.
    const share = Math.min(1, player.scale / cell.scale)
    const swim = player.body.linvel()
    const v = cell.body.linvel()
    const draw = Math.max(-1, gap) * 9
    cell.body.setLinvel({ x: v.x + (swim.x + (dx / d) * draw - v.x) * 0.5 * share, y: v.y + (swim.y + (dy / d) * draw - v.y) * 0.5 * share, z: 0 }, true)
    cell.speed *= 0.9
    if (share < 1) player.tug = { x: player.tug.x - (dx / d) * draw * (1 - share), y: player.tug.y - (dy / d) * draw * (1 - share) }
  }

  nourish(growth: number, dna: number, x: number, y: number) {
    const gut = hasTrait('gut')
    this.player.health = Math.min(this.maxHealth(this.player), this.player.health + (gut ? 5 : 2.5) * boostsOf(getGame()).mealHeal)
    this.pop('eat', x, y)
    play('eat')
    if (this.rising || getGame().mode !== 'play') return
    if (hasTrait('rush')) this.zoomUntil = Math.max(this.zoomUntil, this.time + 0.6)
    setGame({ dna: getGame().dna + dna * (this.feasting ? 2 : 1) * this.player.stats.thrift * boostsOf(getGame()).dna })
    this.grow(growth * (gut ? 1.15 : 1) * boostsOf(getGame()).growth)
  }

  grow(amount: number) {
    if (this.rising || getGame().mode !== 'play') return
    const { growth, layer, mutations } = getGame()
    const { need } = LAYERS[layer]
    const next = Math.min(need, growth + amount)
    setGame({ growth: next })
    if (!this.spurting && spurtsDone(layer, next) > this.stage) this.startSpurt()
    // Mutations are random, but they come along as you grow.
    if (mutations < 2 + boostsOf(getGame()).mutations && next > need * [0.28, 0.6, 0.85][mutations]) {
      const id = mutate()
      if (id) {
        announce('mutation', id)
        play('gene')
      }
    }
    this.tryRise()
  }

  private fight() {
    const { player } = this
    for (const a of this.cells) {
      if (a.dead || this.time < a.stunUntil) continue
      for (const b of this.cells) {
        if (a === b || b.dead || friends(a, b) || Math.hypot(a.x - b.x, a.y - b.y) > (a.scale + b.scale) * 2.6) continue
        if (a.species >= 0 && a.species === b.species) continue
        const ours = a.habit === 'player' || a.habit === 'ally'
        const lunging = this.time < a.lungeUntil && this.time > a.windUntil
        // Smaller fry never hurts the player just by being in the way, and a hunter only bites when it lunges.
        if (b === this.player && !a.elite && (a.habit === 'hunter' ? !lunging : player.focus !== a)) continue

        if (this.time > a.biteAt && (ours || a.focus === b || b.focus === a)) {
          for (const mouth of a.stats.mouths) {
            const at = this.toWorld(a, mouth.x, mouth.y)
            const holding = a === this.player && mouth.sips
            if (!mouth.meat || this.gap(b, at.x, at.y) > mouth.reach * a.scale + (holding ? 0.14 : 0)) continue
            const swallowed = b.scale < a.scale * (a === this.player ? GULP : 0.5) && b.habit !== 'player'
            const ratio = Math.min(2, a.scale / b.scale)
            const mine = a === this.player ? boostsOf(getGame()).bite * (hasTrait('rage') && a.health < this.maxHealth(a) * 0.35 ? 1.8 : 1) * (this.feasting ? 1.5 : 1) : 1
            const plain = mouth.bite * ratio * a.fierce * mine
            const full = this.maxHealth(b)
            const dealt = swallowed ? 999 : b === this.player && !a.elite ? Math.max(full * HUNT.least, Math.min(full * HUNT.most, plain)) : plain
            a.biteAt = this.time + 0.5
            a.health = Math.min(this.maxHealth(a), a.health + Math.min(dealt, 30) * mouth.leech)
            if (a === this.player) a.focus = b
            this.damage(b, dealt, a, mouth, !!holding)
            if (b === this.player && !a.elite) {
              a.windUntil = a.lungeUntil = 0
              a.stunUntil = this.time + 1.1
            }
            if (holding) {
              a.gulpAt = this.time
              if (!this.held && !b.dead && this.time > this.holdAt) this.held = { cell: b, until: this.time + 3 * mouth.sips }
            }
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

  private damage(cell: Cell, amount: number, by: Cell, effects?: Effects, holding = false) {
    if (cell.dead || cell.sister) return
    if (by === this.player && getGame().friends.includes(cell.species)) {
      // Biting a friend ends the friendship with its whole kind.
      setGame({ friends: getGame().friends.filter((id) => id !== cell.species) })
      announce('foe', String(cell.species))
    }
    if (cell.elite && this.time < cell.stunUntil) amount *= 2.5
    else if (cell.habit === 'hunter' && this.time < cell.stunUntil) amount *= 1.6
    if (by.elite) amount *= 0.42
    cell.health -= (amount * (cell.shut ? 0.08 : 1) / (1 + cell.stats.guard)) * (cell === this.player ? boostsOf(getGame()).hurt * HARDNESS[getSettings().hard].hurt : 1)
    cell.hurt = 1
    if (effects) {
      this.poison(cell, effects.venom, by)
      if (effects.shock) cell.stunUntil = this.time + effects.shock * (cell.elite ? 0.5 : 1)
    }
    const dx = cell.x - by.x
    const dy = cell.y - by.y
    const d = Math.hypot(dx, dy) || 1
    const push = 3.2 * Math.min(1.5, by.scale / cell.scale)
    if (!holding) cell.body.setLinvel({ x: (dx / d) * push, y: (dy / d) * push, z: 0 }, true)
    this.pop('hit', cell.x - (dx / d) * 0.3, cell.y - (dy / d) * 0.3)
    if (cell === this.player) {
      play('hurt')
      this.jolt(0.08, 0.7)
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
    const ours = by.habit === 'player' || by.habit === 'ally'
    const chunks = Math.round((2 + cell.scale * 5) * (ours ? boostsOf(getGame()).chunks : 1))
    for (let i = 0; i < chunks; i++) this.drop('meat', cell.x + between(-0.3, 0.3), cell.y + between(-0.3, 0.3), 1.6)
    if (cell === this.player) {
      this.respawn = 1.6
      // You never lose a spurt you have already had.
      const { growth, layer } = getGame()
      setGame({ growth: Math.max((this.stage / SPURTS) * LAYERS[layer].need, Math.floor(growth * (1 - HARDNESS[getSettings().hard].loss))) })
      this.streak = 0
      count('death')
      remark('death')
    } else if (ours) {
      const worth = cell.elite ? 14 : Math.max(0.25, Math.min(3, (cell.scale / this.player.scale) * 1.6 - 0.4))
      const double = this.tides.is('hunt') && cell.habit === 'hunter' ? 2 : 1
      this.shower(cell.x, cell.y, worth * double * boostsOf(getGame()).prize, cell.elite ? 12 : 5)
      if (by === this.player) this.nibble(3)
      count('kill')
      if (cell.elite) {
        count('giant')
        remark('giant', String(cell.species))
        this.achieve('giant')
      }
      this.learn(cell.species)
      this.jolt(cell.elite ? 0.3 : cell.scale > this.player.scale * GULP ? 0.09 : 0.03, cell.elite ? 1 : 0.3)
      this.grow(cell.elite ? 30 : 1 + 4 * Math.min(1.5, cell.scale / this.player.scale))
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
    this.spurting = 0
    this.riseShare = 1 - this.stage / SPURTS
    play('rise')
    const { layer } = getGame()
    if (layer === LAYERS.length - 1) return
    enterLayer(layer + 1)
    this.stage = 0
  }

  /** A sudden jump in size. Some that hunted you are now your prey. */
  private startSpurt() {
    this.stage = spurtsDone(getGame().layer, getGame().growth)
    this.spurting = 0.0001
    this.player.health = this.maxHealth(this.player)
    this.player.bornAt = this.time
    this.kick = 1
    this.pop('gene', this.player.x, this.player.y, 4)
    play('spurt')
    announce('bigger', outgrownAt(getGame().layer, this.stage).join())
  }

  private spurt() {
    this.shrink(RISE_SCALE ** (STEP / SPURT_SECONDS / SPURTS))
    this.spurting += STEP / SPURT_SECONDS
    if (this.spurting < 1) return
    this.spurting = 0
    for (const cell of this.cells) {
      if (cell.habit !== 'hunter' || cell.elite || cell.scale > this.player.scale) continue
      if (Math.hypot(cell.x - this.player.x, cell.y - this.player.y) > 6) continue
      cell.mood = 'flee'
      cell.focus = this.player
      cell.thinkAt = this.time + 3
    }
  }

  /** You grow, so everything around you seems to shrink. */
  private rise() {
    const step = STEP / RISE_SECONDS
    this.rising += step
    const final = getGame().layer === LAYERS.length - 1 && getGame().growth >= LAYERS[LAYERS.length - 1].need
    if (!final) {
      this.shrink(RISE_SCALE ** (step * this.riseShare))
    }
    if (this.rising >= 1) {
      this.rising = 0
      if (final) finish()
      else if (pendingTurn(getGame())) setGame({ mode: 'life' })
    }
  }

  private shrink(f: number) {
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
    for (const pod of this.pods) {
      pod.size *= f
      pull(pod)
    }
  }

  private tidy() {
    tension.level = this.player.dead ? 0 : this.cells.reduce((most, c) => (c.focus === this.player && c.mood === 'chase' && !c.dead ? Math.max(most, c.elite ? 1 : 0.6) : most), this.tides.passer ? 1 : 0)
    const far = (thing: { x: number; y: number }, more = 1) =>
      Math.abs(thing.x - this.player.x) > FAR.x * more || Math.abs(thing.y - this.player.y) > FAR.y * more
    const before = this.cells.length + this.rocks.length + this.pods.length
    this.cells = this.cells.filter((cell) => {
      if (cell === this.player || (!cell.dead && !far(cell, cell.elite ? 9 : cell.habit === 'ally' ? 1.4 : 1) && cell.scale > 0.075)) return true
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
    this.pods = this.pods.filter((p) => !far(p, 1.2) && p.size > 0.25)
    this.genes = this.genes.filter((g) => !far(g, 1.6))
    this.pops = this.pops.filter((p) => this.time - p.at < 1)
    if (this.cells.length + this.rocks.length + this.pods.length !== before) this.version++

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
