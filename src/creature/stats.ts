import { placePart, isPaired } from './build'
import type { Design, Part, PartType } from './design'
import { radiusAt, volumeOf, xAt, centerAt } from './surface'

export interface PartInfo {
  name: string
  /** DNA price at normal size. */
  cost: number
  /** The water layer where this part is found for certain. */
  layer: number
}

export const PARTS: Record<PartType, PartInfo> = {
  rasp: { name: 'Plant mouth', cost: 8, layer: 0 },
  snapper: { name: 'Meat mouth', cost: 14, layer: 0 },
  siphon: { name: 'Drinking mouth', cost: 18, layer: 2 },
  whip: { name: 'Tail', cost: 10, layer: 0 },
  fuzz: { name: 'Hairs', cost: 8, layer: 0 },
  frill: { name: 'Fin', cost: 12, layer: 1 },
  spike: { name: 'Spike', cost: 12, layer: 1 },
  plate: { name: 'Armor', cost: 14, layer: 2 },
  dart: { name: 'Stinger', cost: 20, layer: 3 },
  eye: { name: 'Eye', cost: 6, layer: 0 },
  lantern: { name: 'Glow', cost: 12, layer: 2 },
  sunpatch: { name: 'Sun catcher', cost: 16, layer: 3 },
}

export interface Meters {
  speed: number
  turn: number
  bite: number
  guard: number
  sight: number
  heal: number
}

export interface Mouth {
  x: number
  y: number
  reach: number
  bite: number
  plants: boolean
  meat: boolean
}

export interface Stats extends Meters {
  health: number
  dash: number
  sting: number
  lure: number
  mouths: Mouth[]
  /** Spike tips, in the creature's own space. */
  spikes: { x: number; y: number; power: number }[]
}

/** How each of a part's three forms shifts what it does: [main strength, side strength]. */
const FORM: Record<PartType, [number, number][]> = {
  rasp: [[1, 1], [0.8, 1.6], [1.2, 0.8]],
  snapper: [[1, 1], [1.35, 0.7], [0.8, 1.4]],
  siphon: [[1, 1], [0.8, 1.6], [1.3, 0.8]],
  whip: [[1, 0.2], [0.85, 0.8], [1.25, -0.3]],
  fuzz: [[1, 1], [0.6, 1.9], [1.35, 0.4]],
  frill: [[1, 1], [0.6, 1.7], [1.4, 0.5]],
  spike: [[1, 1], [1.3, 0.8], [0.7, 1.3]],
  plate: [[1, 1], [0.8, 0.4], [1.25, 1.6]],
  dart: [[1, 1], [0.7, 1], [1.35, 1]],
  eye: [[1, 1], [1.25, 1], [1.1, 1]],
  lantern: [[1, 1], [0.7, 2], [1.25, 0.6]],
  sunpatch: [[1, 1], [0.8, 1], [1.25, 1]],
}

const FORM_COST = [1, 1.2, 1.3]

export const costOf = (item: Pick<Part, 'type' | 'form' | 'size'>) =>
  Math.round(PARTS[item.type].cost * FORM_COST[item.form] * (0.4 + 0.6 * item.size))

export const designCost = (design: Design) => design.parts.reduce((sum, item) => sum + costOf(item), 0)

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
  let dash = 0
  let sting = 0
  let lure = 0
  let weight = 0
  const mouths: Mouth[] = []
  const spikes: Stats['spikes'] = []

  for (const item of design.parts) {
    const { position, normal } = placePart(body, item)
    const pairs = isPaired(body, item) ? 1.5 : 1
    const [main, side] = FORM[item.type][item.form]
    const power = item.size * pairs
    const behind = Math.max(0, -normal.x)
    switch (item.type) {
      case 'whip':
        // A tail pushes best when it points straight back.
        thrust += 1.7 * main * power * (0.3 + 0.7 * behind)
        turn += 0.5 * side * power
        break
      case 'fuzz':
        thrust += 0.45 * main * power
        turn += 0.6 * side * power
        break
      case 'frill':
        turn += 0.65 * main * power
        dash += 0.35 * side * power
        break
      case 'plate':
        guard += 0.45 * main * power
        weight += 0.13 * side * power
        break
      case 'spike': {
        const length = 0.75 * item.size * side
        spikes.push({ x: position.x + normal.x * length, y: position.y + normal.y * length, power: 9 * main * power })
        weight += 0.03 * power
        break
      }
      case 'dart':
        sting += 9 * main * power
        break
      case 'eye':
        sight += 0.75 * main * power * (0.65 + 0.35 * Math.max(0, normal.x + 0.4))
        break
      case 'lantern':
        sight += 0.5 * main * power
        lure += 0.6 * side * power
        break
      case 'sunpatch':
        // Sun catchers work best on top, where the light lands.
        heal += 1.3 * main * power * (0.4 + 0.6 * Math.max(0, normal.y))
        break
      default: {
        const length = (item.type === 'siphon' ? 0.75 : 0.35) * item.size
        const bite = { rasp: 3, snapper: 11, siphon: 6 }[item.type]
        mouths.push({
          x: position.x + normal.x * length,
          y: position.y + normal.y * length,
          reach: 0.34 * item.size * (item.type === 'rasp' ? side : 1),
          bite: bite * main * item.size,
          plants: item.type !== 'snapper',
          meat: item.type !== 'rasp',
        })
      }
    }
  }

  const drag = 0.55 + 0.75 * thickest + weight
  const stats: Stats = {
    speed: (1.5 + 4.6 * (1 - Math.exp(-thrust / 2.6))) / drag,
    turn: Math.min(7, turn / (0.75 + 0.25 * drag)),
    bite: Math.max(0, ...mouths.map((mouth) => mouth.bite)),
    guard,
    sight: 1 + sight,
    heal: 0.5 + heal,
    health: 24 + 30 * volume,
    dash,
    sting,
    lure,
    mouths,
    spikes,
  }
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
