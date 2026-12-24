import { Vector3 } from 'three'
import type { GeneType, PartType } from './design'
import { Mesher, SLOT, type V3 } from './mesher'

/**
 * Every part grows out along +Y from the skin, with +X toward the nose.
 * Each has three forms. Shapes are built once and reused.
 */
const { base, second, glow, white, dark, flesh, eyeWhite, iris, pupil } = SLOT
const TAU = Math.PI * 2

const taper = (root: number, tip = 0.01) => (s: number) => root + (tip - root) * s
const ringOf = (n: number, fn: (angle: number, i: number) => void) => {
  for (let i = 0; i < n; i++) fn((i / n) * TAU, i)
}

function lips(m: Mesher, radius: number, height: number, thick: number) {
  m.grid(20, 10, (u, w) => {
    const a = u * TAU
    const b = w * TAU
    const r = radius + Math.cos(b) * thick
    return new Vector3(Math.cos(a) * r, height + Math.sin(b) * thick, Math.sin(a) * r)
  }, flesh, {
    normal: (u, w) => new Vector3(Math.cos(u * TAU) * Math.cos(w * TAU), Math.sin(w * TAU), Math.sin(u * TAU) * Math.cos(w * TAU)),
  })
  m.ball([0, height - thick * 0.7, 0], [radius, thick * 0.7, radius], dark)
}

/** An eyeball looking along +Y: a gold iris with a bar pupil, set in a colored cup. */
function eyeball(m: Mesher, at: V3, r: number, sway = 0) {
  const [x, y, z] = at
  m.ball([x, y - r * 0.18, z], [r * 1.12, r * 0.95, r * 1.12], second, sway)
  m.ball(at, r, (u) => (u < 0.3 ? iris : eyeWhite), sway)
  m.ball([x, y + r * 0.7, z], [r * 0.34, r * 0.36, r * 0.46], pupil, sway)
  m.ball([x + r * 0.14, y + r, z - r * 0.16], r * 0.13, eyeWhite, sway)
}

function hook(m: Mesher, a: number, reach: number, height: number, thick: number, curl: number) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  m.tube(
    [
      [c * reach * 0.55, 0, s * reach * 0.55],
      [c * reach, height * 0.45, s * reach],
      [c * reach * 0.8, height * 0.8, s * reach * 0.8],
      [c * reach * curl, height, s * reach * curl],
    ],
    (u) => thick * (1 - u ** 2.2),
    (u) => (u < 0.3 ? second : white),
    0.05,
    [c, 0, s],
  )
}

function sheet(m: Mesher, width: number, height: number, edge: (u: number) => number, sway: number, lean = 0.35) {
  m.grid(18, 8, (u, w) => {
    const h = w * height * edge(u)
    return new Vector3((u - 0.5) * width - h * lean, h - 0.04, Math.sin(u * 9) * 0.03 * w)
  }, (u, w) => (w > 0.86 ? glow : Math.sin(u * 44) > 0.72 ? base : second), {
    sway: (u, w) => [new Vector3(0, 0, sway * w ** 1.3), u * 5 + w],
  })
}

type Forms = [name: string, make: (m: Mesher) => void][]

const FORMS: Record<PartType, Forms> = {
  rasp: [
    ['Scraper', (m) => {
      lips(m, 0.24, 0.06, 0.1)
      ringOf(10, (a) => m.tube([[Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2], [Math.cos(a) * 0.13, 0.2, Math.sin(a) * 0.13]], taper(0.035), white, 0, undefined, 0, 4))
    }],
    ['Basket', (m) => {
      lips(m, 0.2, 0.04, 0.08)
      ringOf(12, (a) => m.tube([[Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], [Math.cos(a) * 0.34, 0.26, Math.sin(a) * 0.34], [Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4]], taper(0.035, 0.02), (u) => (u > 0.8 ? glow : second), 0.04, [Math.cos(a), 0, Math.sin(a)], a, 8))
    }],
    ['Sweeper', (m) => {
      lips(m, 0.28, 0.05, 0.08)
      ringOf(22, (a, i) => m.tube([[Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32], [Math.cos(a) * 0.48, 0.22, Math.sin(a) * 0.48]], taper(0.022), white, 0.12, [Math.cos(a), 0, Math.sin(a)], i * 0.6, 5))
    }],
  ],
  snapper: [
    ['Jaws', (m) => {
      lips(m, 0.17, 0.03, 0.09)
      hook(m, 0, 0.36, 0.62, 0.11, 0.1)
      hook(m, Math.PI, 0.36, 0.62, 0.11, 0.1)
    }],
    ['Beak', (m) => {
      lips(m, 0.2, 0.02, 0.08)
      m.grid(14, 16, (u, w) => {
        const r = 0.25 * Math.cos(u * Math.PI * 0.5) ** 0.7
        return new Vector3(Math.cos(w * TAU) * r + 0.12 * u * u - (Math.cos(w * TAU) < 0 ? 0.05 : 0), u * 0.62, Math.sin(w * TAU) * r * 0.75)
      }, (u) => (u > 0.75 ? dark : u > 0.62 ? second : glow))
    }],
    ['Ring fangs', (m) => {
      lips(m, 0.26, 0.06, 0.11)
      ringOf(7, (a) => hook(m, a, 0.26, 0.4, 0.06, 0.4))
    }],
  ],
  siphon: [
    ['Straw', (m) => {
      m.tube([[0, -0.05, 0], [0, 0.35, 0], [0, 0.72, 0]], (s) => 0.16 - 0.1 * s + (s > 0.9 ? 0.05 : 0), (s) => (s > 0.88 ? flesh : Math.sin(s * 30) > 0 ? second : base), 0.05, [0, 0, 1])
    }],
    ['Trunk', (m) => {
      m.tube([[0, -0.05, 0], [0.06, 0.35, 0], [-0.12, 0.7, 0], [-0.34, 0.92, 0]], (s) => 0.17 - 0.09 * s + (s > 0.9 ? 0.05 : 0), (s) => (s > 0.9 ? flesh : base), 0.16)
    }],
    ['Triple', (m) => {
      ringOf(3, (a) => m.tube([[Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2], [Math.cos(a) * 0.24, 0.6, Math.sin(a) * 0.24]], (s) => 0.09 - 0.045 * s + (s > 0.88 ? 0.03 : 0), (s) => (s > 0.85 ? flesh : second), 0.08, [Math.cos(a), 0, Math.sin(a)], a))
    }],
  ],
  vortex: [
    ['Trumpet', (m) => {
      m.grid(16, 24, (u, w) => {
        const r = 0.1 + 0.36 * u ** 2.2
        return new Vector3(Math.cos(w * TAU) * r, u * 0.6 - 0.04, Math.sin(w * TAU) * r)
      }, (u) => (u > 0.9 ? flesh : Math.sin(u * 30) > 0.4 ? base : second))
      ringOf(22, (a, i) => m.tube([[Math.cos(a) * 0.45, 0.54, Math.sin(a) * 0.45], [Math.cos(a) * 0.56, 0.72, Math.sin(a) * 0.56]], taper(0.022), glow, 0.16, [-Math.sin(a), 0, Math.cos(a)], i * 0.57, 5))
    }],
    ['Twin wheels', (m) => {
      for (const side of [-1, 1]) {
        m.tube([[0, 0, 0], [0, 0.18, side * 0.12], [0, 0.34, side * 0.26]], taper(0.14, 0.09), second, 0, undefined, 0, 8)
        m.ball([0, 0.36, side * 0.28], [0.22, 0.07, 0.22], flesh)
        ringOf(14, (a, i) => m.tube([[Math.cos(a) * 0.2, 0.38, side * 0.28 + Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0.52, side * 0.28 + Math.sin(a) * 0.32]], taper(0.022), glow, 0.12, [-Math.sin(a), 0, Math.cos(a)], i * 0.9 * side, 4))
      }
    }],
    ['Spiral', (m) => {
      lips(m, 0.16, 0.03, 0.09)
      for (let i = 0; i < 30; i++) {
        const a = i * 0.42
        const r = 0.12 + i * 0.013
        m.tube([[Math.cos(a) * r, i * 0.014, Math.sin(a) * r], [Math.cos(a) * (r + 0.05), 0.24 + i * 0.012, Math.sin(a) * (r + 0.05)]], taper(0.032, 0.012), (s) => (s > 0.55 ? glow : second), 0.1, [-Math.sin(a), 0, Math.cos(a)], i * 0.42, 5)
      }
    }],
  ],
  whip: [
    ['Whip', (m) => {
      m.ball([0, 0, 0], [0.15, 0.09, 0.15], second)
      m.tube([[0, 0, 0], [0.05, 0.6, 0], [-0.05, 1.2, 0], [0, 1.9, 0]], taper(0.085, 0.02), (s) => (s > 0.85 ? glow : second), 0.3, undefined, 0, 26)
    }],
    ['Twin', (m) => {
      for (const side of [-1, 1]) {
        m.ball([side * 0.12, 0, 0], [0.12, 0.08, 0.12], second)
        m.tube([[side * 0.12, 0, 0], [side * 0.3, 0.6, 0], [side * 0.34, 1.35, 0]], taper(0.065, 0.015), (s) => (s > 0.82 ? glow : second), 0.24, undefined, side, 22)
      }
    }],
    ['Paddle', (m) => {
      m.tube([[0, 0, 0], [0, 0.4, 0], [0, 0.8, 0]], taper(0.1, 0.05), second, 0.12)
      m.grid(16, 10, (u, w) => new Vector3((w - 0.5) * 0.85 * Math.sin(Math.min(1, u * 1.15 + 0.06) * Math.PI) ** 0.7, 0.62 + u * 0.9, 0), (u, w) => (Math.abs(w - 0.5) > 0.4 || u > 0.93 ? glow : Math.sin(u * 40) > 0.6 ? base : second), {
        sway: (u) => [new Vector3(0.12 + u * 0.12, 0, 0.16 * u), 2 + u * 2],
      })
    }],
  ],
  fuzz: [
    ['Tuft', (m) => {
      for (let i = 0; i < 19; i++) {
        const r = 0.055 * Math.sqrt(i) * 1.15
        const x = Math.cos(i * 2.4) * r
        const z = Math.sin(i * 2.4) * r
        m.tube([[x, 0, z], [x * 1.7, 0.2, z * 1.7], [x * 2, 0.42, z * 2]], taper(0.024, 0.008), (s) => (s > 0.7 ? glow : second), 0.13, undefined, x * 9, 6)
      }
    }],
    ['Comb', (m) => {
      m.ball([0, 0, 0], [0.55, 0.05, 0.08], second)
      for (let i = 0; i < 15; i++) {
        const x = (i / 14 - 0.5) * 1.02
        m.tube([[x, 0, 0], [x - 0.04, 0.18, 0], [x - 0.1, 0.36, 0]], taper(0.03, 0.01), (s) => (s > 0.6 ? glow : second), 0.14, undefined, x * 8, 6)
      }
    }],
    ['Crown', (m) => {
      ringOf(20, (a) => m.tube([[Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.4, 0.2, Math.sin(a) * 0.4], [Math.cos(a) * 0.55, 0.36, Math.sin(a) * 0.55]], taper(0.03, 0.01), (s) => (s > 0.65 ? glow : second), 0.1, [-Math.sin(a), 0, Math.cos(a)], a * 2, 6))
    }],
  ],
  frill: [
    ['Fan', (m) => sheet(m, 0.75, 0.7, (u) => Math.sin((0.12 + u * 0.8) * Math.PI) ** 0.6, 0.12)],
    ['Sail', (m) => sheet(m, 0.62, 1.15, (u) => 0.25 + 0.75 * (1 - u) ** 0.8 * Math.min(1, u * 9 + 0.2), 0.16, 0.5)],
    ['Ribbon', (m) => sheet(m, 1.5, 0.36, (u) => (0.72 + 0.28 * Math.sin(u * 22)) * Math.min(1, Math.min(u, 1 - u) * 7 + 0.1), 0.14, 0.1)],
  ],
  gasbag: [
    ['Float', (m) => {
      m.tube([[0, 0, 0], [0, 0.12, 0], [0, 0.22, 0]], taper(0.12, 0.08), second, 0, undefined, 0, 5)
      m.ball([0, 0.42, 0], [0.32, 0.27, 0.27], (u, w) => (u < 0.18 ? glow : Math.sin(w * TAU * 4) > 0.82 ? base : second), 0.03)
    }],
    ['Cluster', (m) => {
      const spots: V3[] = [[0, 0.32, 0], [0.24, 0.2, 0.08], [-0.24, 0.2, 0.05], [0.05, 0.18, 0.24], [0, 0.18, -0.24]]
      spots.forEach((at, i) => m.ball(at, 0.17 - i * 0.012, (u) => (u < 0.25 ? glow : second), 0.03, i))
    }],
    ['Tubes', (m) => {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.17
        const h = 0.62 - Math.abs(i - 2) * 0.13
        m.tube([[x, 0, 0], [x * 1.1, h * 0.5, 0], [x * 1.2, h, 0]], (s) => 0.085 * Math.sqrt(Math.max(0, 1 - (Math.max(0, s - 0.75) / 0.25) ** 2)), (s) => (s > 0.72 ? glow : second), 0.04, undefined, i)
      }
    }],
  ],
  spike: [
    ['Thorn', (m) => {
      m.ball([0, 0, 0], [0.17, 0.08, 0.17], second)
      m.tube([[0, 0, 0], [0, 0.4, 0], [0, 0.85, 0]], taper(0.14), (s) => (s < 0.25 ? second : white), 0, undefined, 0, 10)
    }],
    ['Horn', (m) => {
      m.ball([0, 0, 0], [0.19, 0.09, 0.19], second)
      m.tube([[0, 0, 0], [-0.08, 0.35, 0], [0.08, 0.7, 0], [0.42, 0.88, 0]], taper(0.16), (s) => (Math.sin(s * 34) > 0.3 && s < 0.7 ? second : white))
    }],
    ['Burst', (m) => {
      m.ball([0, 0.02, 0], [0.2, 0.12, 0.2], second)
      const points: V3[] = [[0, 0.62, 0], [0.4, 0.42, 0], [-0.4, 0.42, 0], [0, 0.42, 0.4], [0, 0.42, -0.4]]
      for (const tip of points) m.tube([[0, 0, 0], [tip[0] / 2, tip[1] / 2, tip[2] / 2], tip], taper(0.075), (s) => (s < 0.3 ? second : white), 0, undefined, 0, 6)
    }],
  ],
  plate: [
    ['Dome', (m) => {
      m.ball([0, 0, 0], [0.42, 0.2, 0.38], (u) => (u < 0.16 ? glow : second))
      ringOf(9, (a) => m.ball([Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.33], 0.05, white))
    }],
    ['Ridge', (m) => {
      for (let i = 0; i < 4; i++) {
        const h = [0.3, 0.42, 0.36, 0.22][i]
        const x = 0.36 - i * 0.24
        m.ball([x, h * 0.3, 0], [0.15, h, 0.07], (u) => (u < 0.3 ? glow : second))
      }
    }],
    ['Shingles', (m) => {
      for (let i = 0; i < 4; i++) m.ball([0.36 - i * 0.24, 0.02 + i * 0.03, 0], [0.24, 0.12, 0.36 - Math.abs(i - 1.5) * 0.06], (_, w) => (w > 0.36 && w < 0.64 ? glow : second))
    }],
  ],
  dart: [
    ['Pod', (m) => {
      m.ball([0, 0.1, 0], [0.24, 0.2, 0.24], flesh)
      ringOf(6, (a) => m.tube([[Math.cos(a) * 0.13, 0.2, Math.sin(a) * 0.13], [Math.cos(a) * 0.17, 0.46, Math.sin(a) * 0.17]], taper(0.03), glow, 0, undefined, 0, 4))
    }],
    ['Quills', (m) => {
      for (let i = 0; i < 9; i++) {
        const x = (i / 8 - 0.5) * 0.7
        m.tube([[x, 0, 0], [x - 0.12, 0.3, 0], [x - 0.3, 0.62 - Math.abs(x) * 0.4, 0]], taper(0.035), (s) => (s > 0.7 ? flesh : white), 0.03, undefined, x * 4, 6)
      }
    }],
    ['Bulb', (m) => {
      m.tube([[0, 0, 0], [0, 0.2, 0], [0, 0.34, 0]], taper(0.1, 0.07), second, 0, undefined, 0, 6)
      m.ball([0, 0.5, 0], 0.22, flesh)
      ringOf(8, (a) => m.ball([Math.cos(a) * 0.2, 0.55, Math.sin(a) * 0.2], 0.055, glow))
    }],
  ],
  cloud: [
    ['Puffer', (m) => {
      m.ball([0, 0.16, 0], [0.32, 0.24, 0.32], (_, w) => (Math.sin(w * TAU * 5) > 0.55 ? flesh : second))
      ringOf(5, (a) => m.tube([[Math.cos(a) * 0.16, 0.32, Math.sin(a) * 0.16], [Math.cos(a) * 0.24, 0.46, Math.sin(a) * 0.24], [Math.cos(a) * 0.28, 0.5, Math.sin(a) * 0.28]], (s) => 0.05 + s * 0.03, (s) => (s > 0.8 ? dark : flesh), 0, undefined, 0, 5))
    }],
    ['Chimney', (m) => {
      m.tube([[0, -0.03, 0], [0.04, 0.3, 0], [0, 0.6, 0], [0.03, 0.78, 0]], (s) => 0.2 - 0.12 * Math.sin(s * 2.4) + (s > 0.85 ? 0.06 : 0), (s) => (s > 0.86 ? dark : Math.sin(s * 26) > 0.2 ? flesh : second), 0.05)
    }],
    ['Pores', (m) => {
      for (let i = 0; i < 7; i++) {
        const r = i ? 0.27 : 0
        const x = Math.cos(i * TAU / 6) * r
        const z = Math.sin(i * TAU / 6) * r
        m.ball([x, 0.03, z], [0.14, 0.1, 0.14], second)
        m.ball([x, 0.1, z], [0.07, 0.045, 0.07], dark)
      }
    }],
  ],
  eye: [
    ['Bright eye', (m) => eyeball(m, [0, 0.1, 0], 0.24)],
    ['Stalk eye', (m) => {
      m.tube([[0, -0.03, 0], [0.05, 0.25, 0], [0, 0.5, 0]], taper(0.1, 0.07), base, 0.07)
      eyeball(m, [0, 0.62, 0], 0.2, 0.07)
    }],
    ['Eye trio', (m) => {
      eyeball(m, [0.16, 0.07, 0], 0.17)
      eyeball(m, [-0.12, 0.06, 0.15], 0.13)
      eyeball(m, [-0.12, 0.06, -0.15], 0.13)
    }],
  ],
  lantern: [
    ['Bulb', (m) => {
      m.ball([0, 0.03, 0], [0.16, 0.08, 0.16], second)
      m.ball([0, 0.2, 0], 0.19, glow)
    }],
    ['Lure', (m) => {
      m.tube([[0, 0, 0], [-0.05, 0.5, 0], [0.18, 0.88, 0], [0.5, 0.9, 0]], taper(0.07, 0.025), base, 0.12, [0, 1, 0])
      m.ball([0.56, 0.84, 0], 0.14, glow, 0.0)
    }],
    ['String', (m) => {
      for (let i = 0; i < 5; i++) m.ball([(i - 2) * 0.24, 0.08, 0], 0.1 - Math.abs(i - 2) * 0.014, glow)
    }],
  ],
  sunpatch: [
    ['Leaf', (m) => {
      m.grid(14, 10, (u, w) => new Vector3(-u * 0.95 + 0.1, 0.05 + Math.sin(u * 2.4) * 0.32, (w - 0.5) * 0.62 * Math.sin((0.05 + u * 0.93) * Math.PI) ** 0.8), (u, w) => (Math.abs(w - 0.5) < 0.07 || Math.sin(u * 30 + Math.abs(w - 0.5) * 16) > 0.85 ? glow : second), {
        sway: (u) => [new Vector3(0, 0.08 * u, 0), u * 2],
      })
    }],
    ['Beads', (m) => {
      for (let i = 0; i < 12; i++) {
        const r = 0.115 * Math.sqrt(i)
        m.ball([Math.cos(i * 2.4) * r, 0.04, Math.sin(i * 2.4) * r], 0.1 - i * 0.004, i % 3 ? second : glow)
      }
    }],
    ['Sun disc', (m) => {
      m.tube([[0, 0, 0], [0, 0.12, 0], [0, 0.24, 0]], taper(0.09, 0.07), base, 0, undefined, 0, 5)
      m.ball([0, 0.26, 0], [0.24, 0.07, 0.24], glow)
      ringOf(9, (a) => m.ball([Math.cos(a) * 0.36, 0.26, Math.sin(a) * 0.36], [0.13, 0.04, 0.13], second))
    }],
  ],
  lasso: [
    ['Coil', (m) => {
      m.ball([0, 0, 0], [0.13, 0.08, 0.13], second)
      const points: V3[] = Array.from({ length: 26 }, (_, i) => [Math.cos(i * 0.75) * 0.13 * Math.min(1, i / 4), i * 0.047, Math.sin(i * 0.75) * 0.13 * Math.min(1, i / 4)])
      m.tube(points, taper(0.045, 0.03), (s) => (s > 0.9 ? glow : second), 0.14, undefined, 0, 60)
      m.ball([Math.cos(25 * 0.75) * 0.13, 1.18, Math.sin(25 * 0.75) * 0.13], 0.075, glow, 0.14, 3.4)
    }],
    ['Grabber', (m) => {
      m.tube([[0, 0, 0], [0.1, 0.4, 0], [-0.05, 0.8, 0], [0.1, 1.1, 0]], taper(0.075, 0.045), second, 0.18)
      ringOf(4, (a) => m.tube([[0.1, 1.08, 0], [0.1 + Math.cos(a) * 0.17, 1.2, Math.sin(a) * 0.17], [0.1 + Math.cos(a) * 0.1, 1.36, Math.sin(a) * 0.1]], taper(0.04, 0.018), glow, 0.18, undefined, 3.4, 6))
    }],
    ['Sticky trio', (m) => {
      ringOf(3, (a, i) => {
        const at = (r: number, h: number): V3 => [Math.cos(a) * r, h, Math.sin(a) * r]
        m.tube([at(0.05, 0), at(0.2, 0.35), at(0.14, 0.7), at(0.32, 0.95)], taper(0.05, 0.022), second, 0.16, [Math.cos(a), 0, Math.sin(a)], i)
        for (const h of [0.35, 0.65, 0.93]) m.ball(at(h === 0.35 ? 0.2 : h === 0.65 ? 0.15 : 0.31, h), 0.055, glow, 0.16 * h, i + h * 3.4)
      })
    }],
  ],
  horn: [
    ['Long horn', (m) => {
      m.ball([0, 0, 0], [0.2, 0.1, 0.2], second)
      m.tube([[0, 0, 0], [0.04, 0.4, 0], [-0.08, 0.8, 0], [-0.34, 1.16, 0]], (s) => 0.15 * (1 - s) ** 0.8, (s) => (Math.sin(s * 34) > 0.55 ? base : second), 0, undefined, 0, 30)
    }],
    ['Antlers', (m) => {
      m.ball([0, 0, 0], [0.18, 0.1, 0.18], second)
      m.tube([[0, 0, 0], [0.05, 0.45, 0], [-0.2, 0.95, 0]], taper(0.12, 0.02), second, 0, undefined, 0, 16)
      m.tube([[0.04, 0.34, 0], [0.26, 0.6, 0.02], [0.34, 0.95, 0]], taper(0.085, 0.012), white, 0, undefined, 0, 12)
      m.tube([[-0.02, 0.62, 0], [-0.24, 0.66, 0.03], [-0.46, 0.86, 0]], taper(0.07, 0.012), white, 0, undefined, 0, 12)
    }],
    ['Crown', (m) => {
      m.ball([0, 0, 0], [0.3, 0.12, 0.3], second)
      ringOf(6, (a) => m.tube([[Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2], [Math.cos(a) * 0.34, 0.34, Math.sin(a) * 0.34], [Math.cos(a) * 0.3, 0.68, Math.sin(a) * 0.3]], taper(0.085, 0.008), (s) => (s > 0.55 ? white : second), 0, undefined, 0, 10))
    }],
  ],
  sucker: [
    ['Cup', (m) => {
      m.tube([[0, 0, 0], [0, 0.1, 0], [0, 0.2, 0]], () => 0.15, second, 0, undefined, 0, 6)
      lips(m, 0.25, 0.26, 0.085)
      ringOf(12, (a) => m.ball([Math.cos(a) * 0.25, 0.35, Math.sin(a) * 0.25], 0.03, glow))
    }],
    ['Foot', (m) => {
      m.tube([[0, 0, 0], [0.08, 0.25, 0], [-0.04, 0.5, 0], [0, 0.72, 0]], (s) => 0.12 - 0.04 * Math.sin(s * Math.PI), second, 0.05)
      m.ball([0, 0.76, 0], [0.32, 0.09, 0.32], second, 0.05, 3)
      m.ball([0, 0.82, 0], [0.25, 0.06, 0.25], flesh, 0.05, 3)
    }],
    ['Pads', (m) => {
      m.ball([0, 0, 0], [0.26, 0.12, 0.26], second)
      ringOf(5, (a) => {
        m.ball([Math.cos(a) * 0.25, 0.13, Math.sin(a) * 0.25], [0.14, 0.1, 0.14], second)
        m.ball([Math.cos(a) * 0.27, 0.21, Math.sin(a) * 0.27], [0.1, 0.04, 0.1], flesh)
      })
      m.ball([0, 0.17, 0], [0.12, 0.08, 0.12], glow)
    }],
  ],
  jet: [
    ['Nozzle', (m) => {
      m.grid(16, 20, (u, w) => {
        const r = 0.24 - 0.13 * Math.sin(u * Math.PI * 0.9) + 0.08 * u ** 4
        return new Vector3(Math.cos(w * TAU) * r, u * 0.62 - 0.04, Math.sin(w * TAU) * r)
      }, (u) => (u > 0.88 ? glow : Math.sin(u * 30) > 0.5 ? base : second))
      m.ball([0, 0.5, 0], [0.11, 0.04, 0.11], dark)
    }],
    ['Twin jets', (m) => {
      m.ball([0, 0, 0], [0.32, 0.16, 0.2], second)
      for (const x of [-0.17, 0.17]) {
        m.tube([[x * 0.7, 0, 0], [x, 0.26, 0], [x * 1.35, 0.52, 0]], (s) => 0.14 - 0.05 * Math.sin(s * Math.PI), (s) => (s > 0.86 ? glow : second), 0, undefined, 0, 12)
        m.ball([x * 1.36, 0.53, 0], [0.085, 0.03, 0.085], dark)
      }
    }],
    ['Bell', (m) => {
      m.grid(14, 36, (u, w) => {
        const a = w * TAU
        const r = (0.1 + 0.36 * Math.sin(u * 1.7)) * (1 + 0.09 * u * Math.sin(a * 8))
        return new Vector3(Math.cos(a) * r, u * 0.56 - 0.03, Math.sin(a) * r)
      }, (u, w) => (u > 0.9 ? glow : Math.sin(w * TAU * 8) > 0.4 ? base : second), { sway: (u, w) => [new Vector3(Math.cos(w * TAU), 0, Math.sin(w * TAU)).multiplyScalar(0.07 * u), u * 2] })
    }],
  ],
  feeler: [
    ['Antenna', (m) => {
      m.ball([0, 0, 0], [0.12, 0.08, 0.12], second)
      m.tube([[0, 0, 0], [0.12, 0.45, 0], [0.36, 0.85, 0], [0.42, 1.2, 0]], taper(0.045, 0.02), second, 0.12, undefined, 0, 24)
      m.ball([0.42, 1.24, 0], 0.085, glow, 0.12, 3.4)
    }],
    ['Whiskers', (m) => {
      m.ball([0, 0, 0], [0.18, 0.1, 0.18], second)
      ringOf(7, (a, i) => m.tube([[Math.cos(a) * 0.08, 0.04, Math.sin(a) * 0.08], [Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3], [Math.cos(a) * 0.62, 1.05, Math.sin(a) * 0.62]], taper(0.026, 0.008), (s) => (s > 0.8 ? glow : white), 0.12, [Math.cos(a), 0, Math.sin(a)], i, 12))
    }],
    ['Comb', (m) => {
      m.tube([[0, 0, 0], [0.1, 0.4, 0], [0.36, 0.72, 0], [0.7, 0.86, 0]], taper(0.06, 0.02), second, 0.08, undefined, 0, 16)
      for (let i = 1; i < 9; i++) {
        const s = i / 9
        const x = 0.02 + 0.68 * s ** 1.35
        const y = 0.12 + 0.76 * Math.sin(s * 1.45)
        for (const z of [-1, 1]) m.tube([[x, y, 0], [x + 0.05, y + 0.12, z * 0.14], [x + 0.13, y + 0.16, z * 0.27]], taper(0.022, 0.007), glow, 0.08, undefined, s * 3.4, 5)
      }
    }],
  ],
}

/** Marks that a gene leaves around the foot of its part. Second-slot areas take the gene's color. */
const MARKS: Record<GeneType, (m: Mesher) => void> = {
  boost: (m) => ringOf(5, (a) => m.ball([Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3], 0.085, second)),
  crust: (m) => ringOf(6, (a) => m.ball([Math.cos(a) * 0.31, 0.04, Math.sin(a) * 0.31], [0.15, 0.085, 0.13], second)),
  surge: (m) => ringOf(3, (a) => {
    const at = (r: number, h: number, twist: number): V3 => [Math.cos(a + twist) * r, h, Math.sin(a + twist) * r]
    m.tube([at(0.24, 0, 0), at(0.33, 0.16, 0.5), at(0.24, 0.26, 0.1), at(0.36, 0.48, 0.5)], taper(0.055), second, 0.03, undefined, a, 9)
  }),
  leech: (m) => ringOf(4, (a, i) => {
    m.ball([Math.cos(a) * 0.29, 0.1, Math.sin(a) * 0.29], [0.1, 0.14, 0.1], second, 0.03, i * 1.6)
    m.ball([Math.cos(a) * 0.29, 0.22, Math.sin(a) * 0.29], 0.04, white, 0.03, i * 1.6)
  }),
  slick: (m) => {
    for (const [r, h] of [[0.27, 0.05], [0.21, 0.15]]) {
      m.grid(26, 8, (u, w) => new Vector3(Math.cos(u * TAU) * (r + Math.cos(w * TAU) * 0.045), h + Math.sin(w * TAU) * 0.045, Math.sin(u * TAU) * (r + Math.cos(w * TAU) * 0.045)), second, {
        normal: (u, w) => new Vector3(Math.cos(u * TAU) * Math.cos(w * TAU), Math.sin(w * TAU), Math.sin(u * TAU) * Math.cos(w * TAU)),
      })
    }
  },
  venom: (m) => ringOf(5, (a, i) => m.tube([[Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24], [Math.cos(a) * 0.34, 0.12, Math.sin(a) * 0.34], [Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42]], (s) => 0.03 + 0.06 * Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.62) ** 3, second, 0.04, [0, 1, 0], i * 1.3, 8)),
  shock: (m) => ringOf(4, (a, i) => {
    m.tube([[Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25], [Math.cos(a) * 0.32, 0.2, Math.sin(a) * 0.32]], taper(0.03, 0.02), white, 0, undefined, 0, 4)
    m.ball([Math.cos(a) * 0.33, 0.26, Math.sin(a) * 0.33], 0.075, second, 0.02, i * 2)
  }),
  regrow: (m) => ringOf(4, (a, i) => {
    m.tube([[Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [Math.cos(a) * 0.36, 0.13, Math.sin(a) * 0.36], [Math.cos(a) * 0.34, 0.3, Math.sin(a) * 0.34]], (s) => 0.075 * Math.sin(Math.min(1, s * 1.02) * Math.PI) + 0.008, second, 0.03, [0, 1, 0], i, 10)
  }),
  lean: (m) => {
    for (const h of [0.03, 0.12]) {
      m.grid(24, 6, (u, w) => {
        const r = 0.3 - h * 0.4 + Math.cos(w * TAU) * 0.022
        return new Vector3(Math.cos(u * TAU) * r, h + Math.sin(w * TAU) * 0.022, Math.sin(u * TAU) * r)
      }, second)
    }
  },
}

const marks = new Map<GeneType, Mesher>()

export function markShape(gene: GeneType) {
  let shape = marks.get(gene)
  if (!shape) {
    shape = new Mesher()
    MARKS[gene](shape)
    marks.set(gene, shape)
  }
  return shape
}

const cache = new Map<string, Mesher>()

export function partShape(type: PartType, form: number) {
  const key = `${type}${form}`
  let shape = cache.get(key)
  if (!shape) {
    shape = new Mesher()
    FORMS[type][form][1](shape)
    cache.set(key, shape)
  }
  return shape
}

export const formName = (type: PartType, form: number) => FORMS[type][form][0]
