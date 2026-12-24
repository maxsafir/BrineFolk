import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three'

/** Paint slots. The shader looks these up, so repainting never rebuilds a mesh. */
export const SLOT = { base: 0, second: 1, glow: 2, white: 3, dark: 4, flesh: 5, body: 6, tint: 7, spark: 8, eyeWhite: 9, iris: 10, pupil: 11 } as const

export type V3 = [number, number, number]
const v = (a: V3) => new Vector3(...a)

/** Collects simple shapes into one mesh, so a whole creature is a single draw. */
export class Mesher {
  position: number[] = []
  normal: number[] = []
  slot: number[] = []
  sway: number[] = []
  phase: number[] = []
  tint: number[] = []
  uv: number[] = []
  index: number[] = []

  private vertex(p: Vector3, n: Vector3, slot: number, sway: Vector3 | null, phase: number, u = 0, w = 0, tint: readonly number[] = [0, 0, 0]) {
    this.position.push(p.x, p.y, p.z)
    this.normal.push(n.x, n.y, n.z)
    this.slot.push(slot)
    this.sway.push(sway?.x ?? 0, sway?.y ?? 0, sway?.z ?? 0)
    this.phase.push(phase)
    this.uv.push(u, w)
    this.tint.push(tint[0], tint[1], tint[2])
  }

  private get count() {
    return this.slot.length
  }

  /** A grid of points. Normals come from the grid itself unless given. */
  grid(
    nu: number,
    nv: number,
    at: (u: number, w: number) => Vector3,
    slot: number | ((u: number, w: number) => number),
    options: { normal?: (u: number, w: number) => Vector3; sway?: (u: number, w: number) => [Vector3, number] } = {},
  ) {
    const start = this.count
    const e = 0.004
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const u = i / nu
        const w = j / nv
        let n = options.normal?.(u, w)
        if (!n) {
          const du = at(Math.min(1, u + e), w).sub(at(Math.max(0, u - e), w))
          const dw = at(u, Math.min(1, w + e)).sub(at(u, Math.max(0, w - e)))
          n = du.cross(dw).normalize()
        }
        const [sway, phase] = options.sway?.(u, w) ?? [null, 0]
        this.vertex(at(u, w), n, typeof slot === 'number' ? slot : slot(u, w), sway, phase, u, w)
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = start + i * (nv + 1) + j
        this.index.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1)
      }
    }
    return this
  }

  /** A tube along points, with its thickness given from 0 at the root to 1 at the tip. */
  tube(points: V3[], radius: (s: number) => number, slot: number | ((s: number) => number), sway = 0, swayDir: V3 = [1, 0, 0], phase = 0, steps = 18) {
    const curve = new CatmullRomCurve3(points.map(v))
    const frames = curve.computeFrenetFrames(steps)
    const dir = v(swayDir)
    const ring = (u: number, w: number) => {
      const i = Math.round(u * steps)
      const angle = w * Math.PI * 2
      return new Vector3()
        .addScaledVector(frames.normals[i], Math.cos(angle))
        .addScaledVector(frames.binormals[i], Math.sin(angle))
    }
    return this.grid(steps, 8, (u, w) => curve.getPoint(u).addScaledVector(ring(u, w), Math.max(0.002, radius(u))), typeof slot === 'number' ? slot : (u) => slot(u), {
      normal: ring,
      sway: (u) => [dir.clone().multiplyScalar(sway * u ** 1.4), phase + u * 3.4],
    })
  }

  ball(at: V3, size: number | V3, slot: number | ((u: number, w: number) => number), sway = 0, phase = 0) {
    const start = this.count
    const s = typeof size === 'number' ? v([size, size, size]) : v(size)
    const unit = (u: number, w: number) =>
      new Vector3(Math.sin(u * Math.PI) * Math.cos(w * Math.PI * 2), Math.cos(u * Math.PI), Math.sin(u * Math.PI) * Math.sin(w * Math.PI * 2))
    this.grid(12, 16, (u, w) => unit(u, w).multiply(s).add(v(at)), slot, {
      normal: (u, w) => unit(u, w).divide(s).normalize(),
      sway: () => [new Vector3(sway, 0, 0), phase],
    })
    // Eyes remember their own middle, so the shader can turn the pupil.
    for (let i = start; i < this.count; i++) if (this.slot[i] >= SLOT.eyeWhite) this.tint.splice(i * 3, 3, ...at)
    return this
  }

  /**
   * Copies another mesh in with a transform. A tint recolors its painted
   * areas, and `as` sends those areas to a different slot.
   */
  add(other: Mesher, matrix: Matrix4, tint?: readonly number[], as: number = SLOT.tint) {
    const start = this.count
    const p = new Vector3()
    const q = new Quaternion()
    const scale = new Vector3()
    matrix.decompose(p, q, scale)
    for (let i = 0; i < other.count; i++) {
      const at = new Vector3().fromArray(other.position, i * 3).applyMatrix4(matrix)
      const n = new Vector3().fromArray(other.normal, i * 3).applyQuaternion(q)
      const sway = new Vector3().fromArray(other.sway, i * 3).multiply(scale).applyQuaternion(q)
      const recolor = tint && other.slot[i] === SLOT.second
      const eye = other.slot[i] >= SLOT.eyeWhite
      const middle = eye ? new Vector3().fromArray(other.tint, i * 3).applyMatrix4(matrix).toArray() : tint
      this.vertex(at, n, recolor ? as : other.slot[i], sway, other.phase[i], other.uv[i * 2], other.uv[i * 2 + 1], middle)
    }
    for (const i of other.index) this.index.push(i + start)
    return this
  }

  build() {
    const geometry = new BufferGeometry()
    const set = (name: string, data: number[], size: number) =>
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), size))
    set('position', this.position, 3)
    set('normal', this.normal, 3)
    set('aSlot', this.slot, 1)
    set('aSway', this.sway, 3)
    set('aPhase', this.phase, 1)
    set('uv', this.uv, 2)
    set('aTint', this.tint, 3)
    geometry.setIndex(this.index)
    geometry.computeBoundingSphere()
    return geometry
  }
}
