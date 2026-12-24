import { isPaired, placePart } from './build'
import { GENES, INSIDES, PARTS, SKIN_INFO } from './catalog'
import { SKINS, type Design, type GeneType, type Part, type PartType } from './design'
import { centerAt, radiusAt, volumeOf, xAt } from './surface'

export interface Meters {
  speed: number
  turn: number
  dash: number
  bite: number
  guard: number
  health: number
  sight: number
  heal: number
}

/** What a hit carries besides damage. */
export interface Effects {
  venom: number
  shock: number
  leech: number
}

export interface Mouth extends Effects {
  x: number
  y: number
  reach: number
  bite: number
  plants: boolean
  meat: boolean
  /** How far away it draws food in from. */
  pull: number
  /** How well it holds on to living prey to drink from it, 0 for not at all. */
  sips: number
}

export interface Stats extends Meters {
  /** How long a dash lasts, on top of the basic time. */
  glide: number
  sting: number
  stingEffects: Effects
  lure: number
  lift: number
  light: number
  thrift: number
  slippery: boolean
  /** Chalk keeps out burning light and most viruses. */
  sheltered: boolean
  /** How much bigger you look to others, 1 for no change. */
  bulk: number
  /** How well you rest on rocks. */
  grip: number
  /** Extra punch behind a dash. */
  jet: number
  /** How far away you feel hunters. */
  feel: number
  cloud: { power: number; size: number } & Effects | null
  lassos: ({ x: number; y: number; nx: number; ny: number; reach: number; strength: number } & Effects)[]
  /** Plates that stun what bites them. */
  jolt: number
  mouths: Mouth[]
  spikes: ({ x: number; y: number; power: number } & Effects)[]
}

/** How each of a part's three forms shifts what it does: [main strength, side strength]. */
const FORM: Record<PartType, [number, number][]> = {
  rasp: [[1, 1], [0.8, 1.6], [1.2, 0.8]],
  snapper: [[1, 1], [1.35, 0.7], [0.8, 1.4]],
  siphon: [[1, 1], [0.8, 1.6], [1.3, 0.8]],
  vortex: [[1, 1], [0.8, 1.3], [1.3, 0.8]],
  whip: [[1, 0.2], [0.85, 0.8], [1.25, -0.3]],
  fuzz: [[1, 1], [0.6, 1.9], [1.35, 0.4]],
  frill: [[1, 1], [0.6, 1.7], [1.4, 0.5]],
  gasbag: [[1, 1], [1.25, 0.6], [0.8, 1.5]],
  spike: [[1, 1], [1.3, 0.8], [0.7, 1.3]],
  plate: [[1, 1], [0.8, 0.4], [1.25, 1.6]],
  dart: [[1, 1], [0.7, 1], [1.35, 1]],
  cloud: [[1, 1], [1.35, 0.8], [0.75, 1.5]],
  eye: [[1, 1], [1.25, 1], [1.1, 1]],
  lantern: [[1, 1], [0.7, 2], [1.25, 0.6]],
  sunpatch: [[1, 1], [0.8, 1], [1.25, 1]],
  lasso: [[1, 1], [1.4, 0.8], [0.8, 1.3]],
  horn: [[1, 1], [1.25, 1.2], [1.1, 0.8]],
  sucker: [[1, 1], [0.8, 1.4], [1.3, 0.8]],
  jet: [[1, 1], [1.25, 1.2], [0.85, 0.7]],
  feeler: [[1, 1], [0.7, 1.7], [1.35, 0.5]],
}

const FORM_COST = [1, 1.25, 1.4]
/** Each extra copy of a part costs this much more than the one before. */
const REPEAT = 0.4

const partPrice = (item: Part, before: number) =>
  Math.round(PARTS[item.type].cost * (item.genes.includes('lean') ? 0.5 : 1) * (0.75 + 0.25 * (item.long ?? 1)) * FORM_COST[item.form] * (0.35 + 0.65 * item.size ** 1.3) * (1 + REPEAT * before)) +
  item.genes.reduce((sum, gene) => sum + (gene ? GENES[gene].cost : 0), 0)

/** The full bill. Repeats of the same thing get steadily dearer. */
export function designCost(design: Design) {
  const seen: Partial<Record<string, number>> = {}
  const count = (key: string) => {
    const before = seen[key] ?? 0
    seen[key] = before + 1
    return before
  }
  let sum = SKIN_INFO[SKINS[design.body.skin]].cost
  for (const item of design.parts) sum += partPrice(item, count(item.type))
  for (const inside of design.insides) if (inside) sum += Math.round(INSIDES[inside].cost * (1 + 0.6 * count(inside)))
  return sum
}

/** What a design would cost with a change, compared with now. */
export const extraCost = (now: Design, next: Design) => designCost(next) - designCost(now)

const plain = (): Effects => ({ venom: 0, shock: 0, leech: 0 })
const cache = new WeakMap<Design, Stats>()

export function statsOf(design: Design): Stats {
  const known = cache.get(design)
  if (known) return known

  const { body } = design
  const volume = volumeOf(body)
  const thickest = Math.max(...body.width) * Math.max(0.8, body.flat)
  let thrust = 0
  let turn = 1.5 + 0.7 / body.length
  let guard = 0
  let sight = 0
  let heal = 0
  let weight = 0
  let slick = 0
  let toughness = 1
  let speedUp = 1
  let dash = 1
  const stats: Stats = {
    speed: 0, turn: 0, dash: 0, bite: 0, guard: 0, health: 0, sight: 0, heal: 0,
    glide: 0, sting: 0, stingEffects: plain(), lure: 0, lift: 0, light: 0, thrift: 1, slippery: false, sheltered: false, bulk: 1, grip: 0, jet: 0, feel: 0,
    cloud: null, lassos: [], jolt: 0, mouths: [], spikes: [],
  }

  for (const item of design.parts) {
    const { position, normal } = placePart(body, item)
    const has = (gene: GeneType) => item.genes.filter((g) => g === gene).length
    const [formMain, formSide] = FORM[item.type][item.form]
    const power = item.size * (isPaired(body, item) ? 1.5 : 1)
    const long = item.long ?? 1
    // Stretching trades strength for reach. Tails are the other way around.
    const main = formMain * long ** (item.type === 'whip' ? 0.35 : -0.3) *
      (1 + 0.35 * has('boost')) * (1 - 0.18 * has('venom')) * (1 - 0.2 * has('leech')) * (1 - 0.1 * has('regrow')) * (has('lean') ? 0.78 : 1)
    const side = formSide * long ** (item.type === 'whip' ? -0.6 : 0.5)
    const effects: Effects = { venom: has('venom') * 4 * item.size, shock: has('shock') * 0.7, leech: has('leech') * 0.4 }
    const tip = (length: number) => ({ x: position.x + normal.x * length * long, y: position.y + normal.y * length * long })

    toughness *= 1 - 0.07 * has('boost')
    guard += 0.24 * has('crust')
    weight += 0.05 * has('crust')
    dash += 0.35 * has('surge')
    turn -= 0.2 * has('surge')
    slick += 0.07 * has('slick')
    guard -= 0.08 * has('slick')
    speedUp *= 1 - 0.05 * has('shock')
    heal += 0.4 * has('regrow')

    switch (item.type) {
      case 'whip':
        thrust += 1.6 * main * power * (0.25 + 0.75 * Math.max(0, -normal.x))
        turn += 0.5 * side * power
        break
      case 'fuzz':
        thrust += 0.42 * main * power
        turn += 0.6 * side * power
        break
      case 'frill':
        turn += 0.65 * main * power
        stats.glide += 0.35 * side * power
        break
      case 'gasbag':
        // Floats work wherever they are, but lift best from above.
        stats.lift += 0.4 * main * power * (0.55 + 0.45 * Math.max(0, normal.y))
        dash += 0.12 * side * power
        thrust += 0.2 * power
        break
      case 'plate':
        guard += 0.42 * main * power
        weight += 0.13 * side * power
        stats.jolt += effects.shock
        break
      case 'spike':
        stats.spikes.push({ ...tip(0.75 * item.size * side), power: 8 * main * power, ...effects })
        weight += 0.03 * power
        break
      case 'dart':
        stats.sting += 8 * main * power
        stats.stingEffects.venom += effects.venom
        stats.stingEffects.shock += effects.shock
        break
      case 'cloud':
        stats.cloud ??= { power: 0, size: 0, ...plain() }
        stats.cloud.power += 3.4 * main * power
        stats.cloud.size = Math.min(4, stats.cloud.size + 1.1 * side * Math.sqrt(power))
        stats.cloud.venom += effects.venom
        break
      case 'eye':
        sight += 0.75 * main * power * (0.65 + 0.35 * Math.max(0, normal.x + 0.4))
        break
      case 'lantern':
        sight += 0.5 * main * power
        stats.lure += 0.6 * side * power
        break
      case 'sunpatch':
        // Sun catchers work best on top, where the light lands.
        stats.light += 1.3 * main * power * (0.35 + 0.65 * Math.max(0, normal.y))
        break
      case 'lasso':
        stats.lassos.push({ ...tip(0.6 * item.size), nx: normal.x, ny: normal.y, reach: 2.4 * side * Math.sqrt(item.size), strength: main * item.size, ...effects })
        break
      case 'horn':
        stats.bulk = Math.min(1.7, stats.bulk + 0.13 * main * side * power)
        weight += 0.04 * power
        break
      case 'sucker':
        stats.grip += 0.9 * main * power
        break
      case 'jet':
        stats.jet += 0.55 * main * power
        thrust += 0.3 * power * Math.max(0, -normal.x)
        dash -= 0.06 * side
        break
      case 'feeler':
        stats.feel += 4 * side * Math.sqrt(power)
        turn += 0.3 * main * power
        break
      default: {
        const bite = { rasp: 3, snapper: 10, siphon: 6, vortex: 1.5 }[item.type]
        stats.mouths.push({
          ...tip({ rasp: 0.35, snapper: 0.35, siphon: 0.75, vortex: 0.55 }[item.type] * item.size),
          reach: (item.type === 'vortex' ? 0.42 : 0.34) * item.size * (item.type === 'rasp' ? side : 1),
          bite: bite * main * item.size,
          plants: item.type !== 'snapper',
          meat: item.type === 'snapper' || item.type === 'siphon',
          pull: { rasp: 0, snapper: 0, siphon: 1.5, vortex: 2.8 }[item.type] * main * Math.sqrt(item.size),
          sips: item.type === 'siphon' ? side : 0,
          ...effects,
          leech: effects.leech + (item.type === 'siphon' ? 0.25 : 0),
        })
      }
    }
  }

  for (const inside of design.insides) {
    if (inside === 'power') {
      speedUp *= 1.09
      dash += 0.3
    } else if (inside === 'store') toughness *= 1.28
    else if (inside === 'stone') turn *= 1.22
    else if (inside === 'core') stats.thrift += 0.25
    else if (inside === 'green') stats.light += 1.4
  }

  const skin = SKINS[body.skin]
  if (skin === 'jelly') heal += 0.6
  if (skin === 'hide') {
    guard += 0.4
    heal -= 0.2
  }
  if (skin === 'slime') {
    slick += 0.14
    stats.slippery = true
  }
  if (skin === 'glass') {
    guard += 1
    weight += 0.2
  }

  if (skin === 'chalk') {
    guard += 0.45
    weight += 0.1
    stats.sheltered = true
  }
  if (skin === 'velvet') {
    speedUp *= 1.05
    turn *= 1.15
    stats.feel += 2.5
  }

  const drag = (0.55 + 0.75 * thickest + weight) * Math.max(0.55, 1 - slick)
  stats.speed = ((1.5 + 4.6 * (1 - Math.exp(-thrust / 2.6))) / drag) * speedUp
  stats.turn = Math.max(1, Math.min(7.5, turn / (0.75 + 0.25 * drag)))
  stats.dash = dash
  stats.bite = Math.max(0, ...stats.mouths.map((mouth) => mouth.bite))
  stats.guard = Math.max(0, guard)
  stats.sight = 1 + sight
  stats.heal = 0.5 + heal + stats.light * 0.5
  stats.health = (22 + 28 * volume) * toughness
  cache.set(design, stats)
  return stats
}

/** The capsule that stands in for a body when things touch. */
export function hullOf(design: Design) {
  const { body } = design
  let radius = 0
  for (let i = 1; i < 6; i++) radius += radiusAt(body, i / 6) / 5
  const half = Math.max(0.02, body.length / 2 - radius)
  return { radius, half, x: xAt(body, 0.5), y: centerAt(body, 0.5) * 0.5 }
}
