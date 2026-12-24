/** A creature is plain data: a body shape, a coat of paint and a list of parts. */

export const RINGS = 6
export const PART_TYPES = [
  'rasp', 'snapper', 'siphon', 'vortex',
  'whip', 'fuzz', 'frill', 'gasbag',
  'spike', 'plate', 'dart', 'cloud',
  'eye', 'lantern', 'sunpatch', 'lasso',
  'horn', 'sucker', 'jet', 'feeler',
] as const
export type PartType = (typeof PART_TYPES)[number]

/** Genes plug into parts. Each one changes what the part does and how it looks. */
export const GENE_TYPES = ['boost', 'crust', 'surge', 'leech', 'slick', 'venom', 'shock', 'regrow', 'lean'] as const
export type GeneType = (typeof GENE_TYPES)[number]
export const GENE_SLOTS = 2

/** Working bodies that float inside the cell and show through its skin. */
export const ORGANELLES = ['power', 'store', 'stone', 'core', 'green'] as const
export type Organelle = (typeof ORGANELLES)[number]

export const SKINS = ['jelly', 'hide', 'slime', 'glass', 'chalk', 'velvet'] as const

export interface Part {
  id: number
  type: PartType
  /** Which of the three grown forms this part has. */
  form: number
  /** Place along the body, 0 at the tail and 1 at the nose. */
  t: number
  /** Place around the body: 0 is the top, a quarter turn faces the viewer. */
  a: number
  size: number
  /** Stretched out (over 1) or squat (under 1). Missing means 1. */
  long?: number
  spin: number
  genes: (GeneType | null)[]
  /** A color of its own, instead of the shared part color. */
  tint?: string
}

export interface Body {
  length: number
  /** Depth compared with height. */
  flat: number
  /** Thickness at each ring, tail to nose. */
  width: number[]
  /** How far each ring is bent up or down. */
  curve: number[]
  skin: number
}

export interface Paint {
  /** Skin, markings, belly, parts and glow. */
  base: string
  second: string
  belly: string
  trim: string
  glow: string
  pattern: number
  scale: number
  /** How strongly the markings show, 0 to 1. */
  strength: number
  /** How see-through the skin is, 0 to 1. */
  clear: number
}

export interface Design {
  body: Body
  paint: Paint
  parts: Part[]
  /** Three places inside the cell. */
  insides: (Organelle | null)[]
}

export const PATTERNS = ['plain', 'spots', 'bands', 'streaks', 'cells', 'clouds', 'fade', 'rings', 'zigzag', 'veins', 'bubbles', 'brush'] as const

export const LIMITS = {
  length: [1.3, 4],
  width: [0.14, 1],
  curve: [-0.8, 0.8],
  flat: [0.45, 1.5],
  size: [0.5, 2],
  long: [0.6, 1.8],
  parts: 24,
} as const

let nextId = 1
export const newPartId = () => nextId++
/** Keeps new ids clear of ones that came from a saved game. */
export function reserveIds(design: Design) {
  for (const part of design.parts) nextId = Math.max(nextId, part.id + 1)
}

export function part(type: PartType, t: number, a: number, size = 1, form = 0, spin = 0): Part {
  return { id: newPartId(), type, form, t, a, size, spin, genes: [null, null] }
}

export function starterDesign(): Design {
  return {
    body: {
      length: 2,
      flat: 1,
      width: [0.3, 0.46, 0.58, 0.64, 0.6, 0.44],
      curve: [0, 0, 0, 0, 0, 0],
      skin: 0,
    },
    paint: { base: '#ff8a5c', second: '#ffd166', belly: '#ffb38a', trim: '#ffc24b', glow: '#fff2b8', pattern: 1, scale: 0.5, strength: 0.9, clear: 0.6 },
    insides: [null, null, null],
    parts: [part('rasp', 1, 0, 0.9), part('eye', 0.78, 0.95, 0.9), part('whip', 0, 0, 1)],
  }
}
