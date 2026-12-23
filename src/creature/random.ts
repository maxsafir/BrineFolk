import { PATTERNS, RINGS, part, type Design, type Paint, type Part } from './design'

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

const PALETTES: [base: string, second: string, glow: string][] = [
  ['#ff6b6b', '#ffd93d', '#fff6b0'],
  ['#8e5bff', '#ff8fd6', '#d6ffe8'],
  ['#ffb02e', '#e5383b', '#ffe8c2'],
  ['#f15bb5', '#5a189a', '#fee440'],
  ['#7bd389', '#1f6f54', '#f9f871'],
  ['#ef476f', '#2b2d6e', '#ffd166'],
  ['#c77dff', '#3c096c', '#ffb3c6'],
  ['#ff9770', '#8d3b72', '#e9ff70'],
  ['#b5e48c', '#e76f51', '#fffbd6'],
  ['#f4a6d7', '#d1495b', '#ffe66d'],
  ['#6a7bff', '#ff9f6b', '#fdffb6'],
  ['#e0c3fc', '#8a2f8f', '#ffcf5c'],
]

export function randomPaint(random: Random): Paint {
  const [base, second, glow] = PALETTES[Math.floor(random() * PALETTES.length)]
  return { base, second, glow, pattern: 1 + Math.floor(random() * (PATTERNS.length - 1)), scale: 0.2 + random() * 0.7 }
}

export type Habit = 'grazer' | 'hunter'

/** Body plans, tail to nose. */
const PLANS = [
  { length: 1.5, width: [0.4, 0.62, 0.72, 0.74, 0.66, 0.46], bend: 0.05 },
  { length: 3, width: [0.16, 0.26, 0.36, 0.44, 0.48, 0.36], bend: 0.28 },
  { length: 2.2, width: [0.22, 0.36, 0.5, 0.68, 0.78, 0.5], bend: 0.15 },
  { length: 2, width: [0.5, 0.72, 0.6, 0.38, 0.5, 0.42], bend: 0.12 },
  { length: 2.6, width: [0.18, 0.5, 0.36, 0.56, 0.4, 0.44], bend: 0.18 },
]

export function randomDesign(random: Random, habit: Habit, richness = 0.6): Design {
  const plan = PLANS[Math.floor(random() * PLANS.length)]
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)]
  const form = () => Math.floor(random() * 3)
  const lean = (random() - 0.5) * 2 * plan.bend
  const parts: Part[] = []
  const chance = (p: number, make: () => void) => random() < p && make()

  if (habit === 'hunter') parts.push(part(random() < 0.8 ? 'snapper' : 'siphon', 1, 0, 1 + random() * 0.5, form()))
  else parts.push(part('rasp', 1, 0, 0.8 + random() * 0.5, form()))

  parts.push(part('eye', 0.7 + random() * 0.14, 0.7 + random() * 0.5, 0.8 + random() * 0.7, form()))
  parts.push(part(random() < 0.75 ? 'whip' : 'fuzz', 0, 0, 0.8 + random() * 0.6, form()))
  chance(richness, () => parts.push(part('frill', 0.35 + random() * 0.25, 0, 0.8 + random() * 0.6, form())))
  chance(richness, () => parts.push(part(pick(['frill', 'fuzz']), 0.3 + random() * 0.2, 2.2 + random() * 0.5, 0.7 + random() * 0.5, form(), random() - 0.5)))
  chance(richness * 0.7, () => parts.push(part(pick(['plate', 'spike', 'lantern', 'sunpatch']), 0.55, random() * 0.5, 0.7 + random() * 0.4, form())))
  chance(richness * 0.6, () => {
    const type = pick(['spike', 'plate', 'dart', 'sunpatch'] as const)
    for (const t of [0.25, 0.45, 0.65]) parts.push(part(type, t, habit === 'hunter' ? 0.55 : 1.5, 0.55 + random() * 0.2, 0))
  })

  return {
    body: {
      length: plan.length * (0.85 + random() * 0.3),
      flat: 0.7 + random() * 0.5,
      width: plan.width.map((w) => Math.min(1, w * (0.85 + random() * 0.3))),
      curve: Array.from({ length: RINGS }, (_, i) => lean * Math.cos((i / (RINGS - 1)) * Math.PI * 1.4)),
    },
    paint: randomPaint(random),
    parts,
  }
}
