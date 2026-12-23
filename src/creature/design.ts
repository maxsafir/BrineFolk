/** A creature is plain data: a body shape, a coat of paint and a list of parts. */

export const RINGS = 6
export const PART_TYPES = [
  'rasp', 'snapper', 'siphon',
  'whip', 'fuzz', 'frill',
  'spike', 'plate', 'dart',
  'eye', 'lantern', 'sunpatch',
] as const
export type PartType = (typeof PART_TYPES)[number]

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
  spin: number
}

export interface Body {
  length: number
  /** Depth compared with height. */
  flat: number
  /** Thickness at each ring, tail to nose. */
  width: number[]
  /** How far each ring is bent up or down. */
  curve: number[]
}

export interface Paint {
  base: string
  second: string
  glow: string
  pattern: number
  scale: number
}

export interface Design {
  body: Body
  paint: Paint
  parts: Part[]
}

export const PATTERNS = ['plain', 'spots', 'bands', 'streaks', 'cells', 'clouds', 'fade', 'rings'] as const

export const LIMITS = {
  length: [1.3, 4],
  width: [0.14, 1],
  curve: [-0.8, 0.8],
  flat: [0.45, 1.5],
  size: [0.5, 2],
  parts: 24,
} as const

let nextId = 1
export const newPartId = () => nextId++
/** Keeps new ids clear of ones that came from a saved game. */
export function reserveIds(design: Design) {
  for (const part of design.parts) nextId = Math.max(nextId, part.id + 1)
}

export function part(type: PartType, t: number, a: number, size = 1, form = 0, spin = 0): Part {
  return { id: newPartId(), type, form, t, a, size, spin }
}

export function starterDesign(): Design {
  return {
    body: {
      length: 2,
      flat: 1,
      width: [0.3, 0.46, 0.58, 0.64, 0.6, 0.44],
      curve: [0, 0, 0, 0, 0, 0],
    },
    paint: { base: '#ff8a5c', second: '#ffd166', glow: '#fff2b8', pattern: 1, scale: 0.5 },
    parts: [part('rasp', 1, 0, 0.9), part('eye', 0.78, 0.95, 0.9), part('whip', 0, 0, 1)],
  }
}
