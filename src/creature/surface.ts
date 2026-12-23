import { Vector3 } from 'three'
import { RINGS, type Body } from './design'

/** Smooth curve through evenly spaced values. */
function smooth(values: number[], t: number) {
  const x = Math.min(0.99999, Math.max(0, t)) * (RINGS - 1)
  const i = Math.floor(x)
  const f = x - i
  const at = (k: number) => values[Math.min(RINGS - 1, Math.max(0, k))]
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
  return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
}

const cap = (t: number) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 3.2))

export const radiusAt = (body: Body, t: number) => Math.max(0.08, smooth(body.width, t)) * cap(t)
export const centerAt = (body: Body, t: number) => smooth(body.curve, t)
export const xAt = (body: Body, t: number) => (t - 0.5) * body.length

export function pointAt(body: Body, t: number, a: number, out = new Vector3()) {
  const r = radiusAt(body, t)
  return out.set(xAt(body, t), centerAt(body, t) + r * Math.cos(a), r * body.flat * Math.sin(a))
}

const p = new Vector3()
const along = new Vector3()
const around = new Vector3()

export function normalAt(body: Body, t: number, a: number, out = new Vector3()) {
  if (t < 0.004) return out.set(-1, 0, 0)
  if (t > 0.996) return out.set(1, 0, 0)
  const e = 0.003
  pointAt(body, t, a, p)
  pointAt(body, t + e, a, along).sub(p)
  pointAt(body, t, a + 0.01, around).sub(p)
  out.crossVectors(around, along).normalize()
  p.y -= centerAt(body, t)
  p.x = 0
  return out.dot(p) < 0 ? out.negate() : out
}

/** The nearest body place for a point given in the creature's own space. */
export function locate(body: Body, point: Vector3) {
  let t = point.x / body.length + 0.5
  if (t > 0.985) t = 1
  if (t < 0.015) t = 0
  const a = Math.atan2(point.z / body.flat, point.y - centerAt(body, t))
  return { t, a }
}

export function volumeOf(body: Body) {
  let sum = 0
  for (let i = 0; i < 12; i++) sum += radiusAt(body, (i + 0.5) / 12) ** 2
  return (sum / 12) * body.length * body.flat
}
