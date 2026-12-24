import { GENES } from './catalog'
import { GENE_TYPES, ORGANELLES, PATTERNS, RINGS, part, type Design, type GeneType, type Paint, type Part, type PartType } from './design'

export type Random = () => number

export function seeded(seed: number): Random {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Palette = [base: string, second: string, belly: string, trim: string, glow: string]

/** Three color families for each layer, from ember to pearl. */
const PALETTES: Palette[][] = [
  [
    ['#ff6b5a', '#7d1d3f', '#ffb08a', '#ffc24b', '#fff0a8'],
    ['#c9553d', '#ffb347', '#7a2b2f', '#f7d08a', '#ffe9b0'],
    ['#e8a33d', '#6b2233', '#ffe0a3', '#d1495b', '#fff6c9'],
  ],
  [
    ['#8e5bff', '#ff8fd6', '#d9c7ff', '#4de0c1', '#d6fff2'],
    ['#f15bb5', '#4a148c', '#ffc2e8', '#8e5bff', '#fee440'],
    ['#4767ff', '#c7f464', '#a9b8ff', '#ff6fb5', '#eaff9e'],
  ],
  [
    ['#ff9770', '#8d3b72', '#ffe3c2', '#e84a78', '#fff3a3'],
    ['#f4a6c0', '#c22f55', '#fff0ea', '#ff8f5a', '#ffe66d'],
    ['#d9486e', '#ffd9a8', '#ff9d9d', '#7a2a5e', '#fff1d0'],
  ],
  [
    ['#7bd389', '#1f6f54', '#e4f7b0', '#f2a541', '#fbff9e'],
    ['#c9d94a', '#d1495b', '#f8f3b8', '#2f8f6b', '#fff9c4'],
    ['#2f9e7a', '#f7d154', '#a6e8b8', '#ff7d5c', '#e7ffb8'],
  ],
  [
    ['#e0c3fc', '#8a2f8f', '#ffffff', '#ff9ecb', '#fff0b8'],
    ['#6a7bff', '#ff9f6b', '#dfe3ff', '#ffd166', '#ffffff'],
    ['#ffd6a5', '#6c5ce7', '#fffaf0', '#fd79a8', '#c8fff4'],
  ],
]

export function randomPaint(random: Random, tier = Math.floor(random() * PALETTES.length)): Paint {
  const family = PALETTES[tier]
  const [base, second, belly, trim, glow] = family[Math.floor(random() * family.length)]
  return {
    base, second, belly, trim, glow,
    pattern: 1 + Math.floor(random() * (PATTERNS.length - 1)),
    scale: 0.2 + random() * 0.7,
    strength: 0.65 + random() * 0.35,
    clear: random(),
  }
}

export type Habit = 'grazer' | 'hunter'

/** Body plans, tail to nose. Each layer leans on its own few. */
const PLANS = {
  bean: { length: 1.5, flat: 0.95, width: [0.4, 0.62, 0.72, 0.74, 0.66, 0.46], bend: 0.05 },
  eel: { length: 3.7, flat: 0.95, width: [0.15, 0.22, 0.3, 0.34, 0.38, 0.3], bend: 0.45 },
  drop: { length: 2.2, flat: 0.95, width: [0.22, 0.36, 0.5, 0.68, 0.78, 0.5], bend: 0.15 },
  gourd: { length: 2, flat: 0.95, width: [0.5, 0.72, 0.6, 0.34, 0.5, 0.42], bend: 0.12 },
  beads: { length: 3, flat: 0.95, width: [0.2, 0.52, 0.27, 0.56, 0.3, 0.5], bend: 0.2 },
  leaf: { length: 2.3, flat: 0.5, width: [0.2, 0.62, 0.9, 0.95, 0.7, 0.3], bend: 0.1 },
  hammer: { length: 2.4, flat: 0.95, width: [0.2, 0.26, 0.3, 0.36, 0.62, 0.86], bend: 0.18 },
  hook: { length: 2.9, flat: 0.95, width: [0.2, 0.36, 0.48, 0.46, 0.4, 0.36], bend: 0.78 },
}

const TIERS: { plans: (keyof typeof PLANS)[]; extras: PartType[]; skin: number }[] = [
  { plans: ['bean', 'drop', 'hook'], extras: ['fuzz', 'spike', 'fuzz', 'feeler'], skin: 1 },
  { plans: ['beads', 'eel', 'gourd'], extras: ['lantern', 'lantern', 'frill', 'lasso', 'feeler'], skin: 0 },
  { plans: ['leaf', 'hook', 'drop'], extras: ['frill', 'gasbag', 'jet', 'frill', 'sucker'], skin: 5 },
  { plans: ['hammer', 'gourd', 'beads', 'eel'], extras: ['sunpatch', 'dart', 'horn', 'cloud'], skin: 4 },
  { plans: ['leaf', 'hammer', 'bean', 'eel'], extras: ['plate', 'gasbag', 'horn', 'sunpatch', 'dart', 'jet'], skin: 3 },
]

export interface Wish {
  habit: Habit
  /** Which layer's style to follow, 0 to 4. */
  tier: number
  /** How likely extra parts are, 0 to 1. */
  richness: number
  allowed?: (type: string) => boolean
}

export function randomDesign(random: Random, { habit, tier, richness, allowed = () => true }: Wish): Design {
  const style = TIERS[tier]
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)]
  const plan = PLANS[pick(style.plans)]
  const form = () => Math.floor(random() * 3)
  const lean = (random() < 0.5 ? -1 : 1) * (0.4 + random() * 0.6) * plan.bend
  const parts: Part[] = []
  const add = (type: PartType, t: number, a: number, size: number, shape = form(), spin = 0) => {
    if (allowed(type)) parts.push(part(type, t, a, size, shape, spin))
  }
  const chance = (p: number, make: () => void) => random() < p && make()

  const mouths = (habit === 'hunter' ? ['snapper', 'snapper', 'siphon'] : ['rasp', 'rasp', 'vortex']) as PartType[]
  const mouth = pick(mouths)
  add(allowed(mouth) ? mouth : 'rasp', 1, 0, 0.85 + random() * 0.5)
  add('eye', 0.7 + random() * 0.14, 0.7 + random() * 0.5, 0.8 + random() * 0.8)
  add(random() < 0.75 || !allowed('fuzz') ? 'whip' : 'fuzz', 0, 0, 0.8 + random() * 0.6)

  chance(richness, () => add(pick(style.extras), 0.35 + random() * 0.25, 0, 0.8 + random() * 0.6))
  chance(richness, () => add(pick(['frill', 'fuzz', ...style.extras]), 0.3 + random() * 0.25, 2.2 + random() * 0.6, 0.7 + random() * 0.5, form(), random() - 0.5))
  chance(richness * 0.6, () => {
    const type = pick(style.extras)
    const a = habit === 'hunter' ? 0.55 : 1.5
    for (const t of [0.25, 0.45, 0.65]) add(type, t, a, 0.5 + random() * 0.2, 0)
  })
  for (const item of parts) {
    const fits = GENE_TYPES.filter((gene) => allowed(gene) && GENES[gene].fits.includes(item.type))
    if (fits.length && random() < richness * 0.35) item.genes = [pick(fits) as GeneType, null]
  }

  const insides = ORGANELLES.filter(allowed)
  return {
    body: {
      length: plan.length * (0.85 + random() * 0.3),
      flat: plan.flat * (0.8 + random() * 0.35),
      width: plan.width.map((w) => Math.min(1, w * (0.88 + random() * 0.24))),
      curve: Array.from({ length: RINGS }, (_, i) => lean * Math.cos((i / (RINGS - 1)) * Math.PI * 1.4)),
      skin: random() < 0.6 ? style.skin : 0,
    },
    paint: randomPaint(random, tier),
    parts,
    insides: [0, 1, 2].map(() => (insides.length && random() < 0.55 ? pick(insides) : null)),
  }
}
