import { Vector3 } from 'three'
import type { Axis, Side } from '../game/legacy'
import { addPart, isPaired, placePart } from './build'
import { part, type Design, type Part } from './design'
import { Mesher, SLOT, type V3 } from './mesher'
import { centerAt, pointAt, radiusAt, xAt } from './surface'

/** Which gift each scale gives, and how deeply it is set. */
export type Gifts = Record<Axis, { side: Side; strength: number }>

const SEGMENTS = 9

/**
 * An imagined descendant: many cells that stayed together. It keeps the
 * player's colors, skin and parts, and the four gifts shape everything else.
 */
export function heirDesign(design: Design, gifts: Gifts): Design {
  const { body } = design
  const thick = Math.max(...body.width)
  // Slimmer for its length, with a neck and a clear head.
  const plan = [0.42, 0.7, 0.86, 0.84, 0.6, 0.78]
  const width = plan.map((w, i) => Math.min(0.85, (0.34 + 0.2 * thick) * w * (0.75 + 0.5 * (body.width[i] / thick)) * (gifts.motion.side === 0 ? 1.22 : gifts.motion.side === 2 ? 0.88 : 1)))
  const lift = [-0.05, 0.05, 0.08, 0.04, 0.22, 0.42]
  const heir: Design = {
    ...design,
    body: { ...body, length: 3.7, flat: Math.max(0.8, body.flat * 0.95), width, curve: body.curve.map((c, i) => c * 0.45 + lift[i]) },
    parts: [],
    insides: [null, null, null],
  }
  const kept = design.parts.map((p): Part => ({ ...p, t: p.t > 0.9 ? 1 : p.t < 0.05 ? 0 : 0.08 + p.t * 0.84, size: Math.min(1.5, p.size) * (p.type === 'whip' ? 0.75 : 0.72) }))
  const mouths = ['rasp', 'snapper', 'siphon', 'vortex']
  // The mouth follows the diet, whatever it was before.
  const mouth = part((['rasp', 'siphon', 'snapper'] as const)[gifts.diet.side], 1, 0, 0.72 + 0.12 * gifts.diet.strength, gifts.diet.side === 2 ? 1 : 0)
  const oldMouth = kept.find((p) => mouths.includes(p.type))
  heir.parts = [{ ...mouth, tint: oldMouth?.tint }, ...kept.filter((p) => !mouths.includes(p.type))]
  if (!heir.parts.some((p) => p.type === 'eye')) heir.parts.push(part('eye', 0.86, 0.9, 0.7))
  if (gifts.temper.side === 2) for (const t of [0.3, 0.45, 0.6]) heir.parts.push(part('spike', t, 0, 0.42 + 0.1 * gifts.temper.strength))
  if (gifts.temper.side === 0) heir.parts.push(part('feeler', 0.9, 0.35, 0.62))
  if (gifts.motion.side === 0) for (const t of [0.22, 0.38, 0.54]) heir.parts.push(part('plate', t, 0.55, 0.62))
  return heir
}

function leg(m: Mesher, root: V3, side: number, reach: number, floor: number, thick: number, phase: number) {
  const knee: V3 = [root[0] + 0.1 * reach, (root[1] + floor) / 2 + 0.24 * reach, root[2] + side * 0.42 * reach]
  const foot: V3 = [root[0] - 0.04, floor, root[2] + side * 0.5 * reach]
  m.tube([root, knee, foot], (s) => thick * (1.15 - 0.55 * s), (s) => (s > 0.86 ? SLOT.second : SLOT.base), 0.03, [1, 0, 0], phase, 16)
  for (const spread of [-0.09, 0.02, 0.13]) {
    m.tube([foot, [foot[0] + spread + 0.05, floor - 0.02, foot[2] + side * 0.05], [foot[0] + spread * 1.6 + 0.12, floor - 0.05, foot[2] + side * 0.08]], (s) => thick * 0.55 * (1 - s * 0.7), SLOT.second, 0.03, [1, 0, 0], phase + 3.4, 6)
  }
}

export function heirGeometry(heir: Design, gifts: Gifts) {
  const { body } = heir
  const m = new Mesher()
  // Each segment is a clump of cells pressed together.
  for (let i = 0; i < SEGMENTS; i++) {
    const t = 0.05 + (i / (SEGMENTS - 1)) * 0.9
    const r = radiusAt(body, t)
    const [x, y] = [xAt(body, t), centerAt(body, t)]
    m.ball([x, y, 0], [Math.max(0.3, body.length / SEGMENTS) * 0.74, r * 1.02, r * body.flat * 1.02], SLOT.body)
    if (i === 0 || i === SEGMENTS - 1) continue
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + (i % 2) * 0.5
      const p = pointAt(body, t, a)
      m.ball([p.x, y + (p.y - y) * 0.82, p.z * 0.82], r * 0.4, SLOT.body)
    }
  }
  for (const item of heir.parts) {
    addPart(m, item, placePart(body, item).matrix)
    if (isPaired(body, item)) addPart(m, item, placePart(body, item, true).matrix)
  }

  const floor = -1.15
  const { side, strength } = gifts.motion
  const spots = side === 0 ? [0.2, 0.4, 0.6] : side === 1 ? [0.25, 0.58] : [0.22, 0.62]
  const reach = side === 2 ? 1.15 + 0.12 * strength : 0.85
  const thick = side === 0 ? 0.15 + 0.015 * strength : side === 1 ? 0.105 : 0.075
  spots.forEach((t, i) => {
    for (const z of [-1, 1]) {
      const p = pointAt(body, t, z * 2.1)
      leg(m, [p.x, p.y + 0.05, p.z * 0.85], z, reach, floor, thick, i * 2 + z)
    }
  })
  if (side === 1) {
    // Fins between the feet: at home in both worlds.
    for (const z of [-1, 1]) {
      m.grid(14, 6, (u, w) => {
        const p = pointAt(body, 0.32 + u * 0.22, z * 1.7)
        return new Vector3(p.x - w * 0.25, p.y - w * 0.12, p.z + z * w * 0.5 * Math.sin(u * Math.PI) ** 0.6)
      }, (_, w) => (w > 0.8 ? SLOT.glow : SLOT.second), { sway: (u, w) => [new Vector3(0, 0.09 * w, 0), u * 3] })
    }
  }
  return m.build()
}
