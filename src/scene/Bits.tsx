import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, Object3D, PlaneGeometry, ShaderMaterial, Vector3,
  type Group, type InstancedMesh, type Mesh,
} from 'three'
import { creatureMaterial, inkOf, water } from '../creature/material'
import { Mesher, SLOT, type V3 } from '../creature/mesher'
import { seeded } from '../creature/random'
import { starterDesign } from '../creature/design'
import { LAYERS } from '../sim/layers'
import { getSim, type Gene, type Pod, type Rock } from '../sim/sim'

const MAX_FOOD = 260

function leafGeometry() {
  const m = new Mesher()
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    m.ball([Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [0.11, 0.11, 0.08], SLOT.second)
  }
  m.ball([0, 0, 0.06], 0.055, SLOT.glow)
  return m.build()
}

function meatGeometry() {
  const m = new Mesher()
  m.ball([0, 0, 0], [0.15, 0.12, 0.12], SLOT.flesh)
  m.ball([0.1, 0.06, 0.03], [0.09, 0.08, 0.08], SLOT.flesh)
  m.ball([-0.02, 0.02, 0.1], 0.045, SLOT.white)
  return m.build()
}

/** A round green swimmer with two whips and one red eye spot. */
function swimmerGeometry() {
  const m = new Mesher()
  m.ball([0, 0, 0], [0.17, 0.13, 0.13], SLOT.second)
  m.ball([-0.02, 0.05, 0.1], 0.05, SLOT.glow)
  for (const side of [1, -1]) m.tube([[0.13, 0.04 * side, 0], [0.26, 0.16 * side, 0], [0.14, 0.27 * side, 0]], (u) => 0.03 - 0.012 * u, SLOT.second, 0, undefined, 0, 8)
  return m.build()
}

function strandGeometry() {
  const m = new Mesher()
  for (const side of [0, Math.PI]) {
    const points: V3[] = Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.8 + side) * 0.09, (i - 4) * 0.055, Math.sin(i * 0.8 + side) * 0.09])
    m.tube(points, () => 0.036, side ? SLOT.second : SLOT.glow, 0, undefined, 0, 16)
  }
  return m.build()
}

const BITES = {
  plant: { shape: leafGeometry, a: '#a4e34a', b: '#fbffb0' },
  meat: { shape: meatGeometry, a: '#ff4d5e', b: '#ffd2bf' },
  swimmer: { shape: swimmerGeometry, a: '#46d18a', b: '#ff5b3a' },
  dna: { shape: strandGeometry, a: '#ffb02e', b: '#fff3c4' },
}

/** Food needs a simple material that works with instancing. */
function FoodKind({ kind }: { kind: keyof typeof BITES }) {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const geometry = useMemo(() => BITES[kind].shape(), [kind])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...water, uA: { value: new Color(BITES[kind].a) }, uB: { value: new Color(BITES[kind].b) } },
        vertexShader: /* glsl */ `attribute float aSlot; varying float vSlot; varying vec3 vN;
          void main() { vSlot = aSlot; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform vec3 uA, uB; varying float vSlot; varying vec3 vN;
          void main() { vec3 n = normalize(vN); float l = 0.5 + 0.5 * dot(n, normalize(vec3(-0.3, 1.0, 0.7)));
          bool core = vSlot > 1.5 && vSlot < 3.5; vec3 c = core ? uB : uA * mix(0.6, 1.05, smoothstep(0.42, 0.48, l));
          // Flat tones and an ink edge, like everything else in the water.
          c = mix(c, vec3(0.03, 0.015, 0.025), 1.0 - smoothstep(0.34, 0.42, n.z)); gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          }`,
      }),
    [kind],
  )

  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    let i = 0
    for (const f of sim.food) {
      if ((f.swims ? 'swimmer' : f.kind) !== kind || i >= MAX_FOOD) continue
      const place = sim.seen(f)
      helper.position.set(place.x, place.y + Math.sin(sim.now * 1.6 + f.id) * 0.06, 0)
      // Swimmers row: they face where they go, and rock with each stroke.
      helper.rotation.set(0, kind === 'dna' ? sim.now * 5 + f.id : 0, f.swims ? Math.atan2(f.vy, f.vx) + Math.sin(sim.now * 14 + f.id) * 0.22 : sim.now * 0.5 + f.id)
      helper.scale.setScalar(f.size * (1 + 0.08 * Math.sin(sim.now * 3 + f.id)))
      helper.updateMatrix()
      mesh.current.setMatrixAt(i++, helper.matrix)
    }
    mesh.current.count = i
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geometry, material, MAX_FOOD]} frustumCulled={false} />
}

export const Food = () => (
  <>
    <FoodKind kind="plant" />
    <FoodKind kind="meat" />
    <FoodKind kind="swimmer" />
    <FoodKind kind="dna" />
  </>
)

/** Scenery is built from each rock's own number, in the style of its layer. */
function rockGeometry(seed: number, layer: number) {
  const random = seeded(seed * 31)
  const m = new Mesher()
  const spin = (r: number, a: number, z = 0): V3 => [Math.cos(a) * r, Math.sin(a) * r, z]
  const lump = (count: number, size: number) => {
    m.ball([0, 0, -0.1], [size, size * 0.84, size * 0.8], SLOT.body)
    for (let i = 0; i < count; i++) m.ball([(random() - 0.5) * 1.3 * size, (random() - 0.5) * 1.1 * size, -0.1], (0.35 + random() * 0.25) * size, SLOT.body)
  }

  if (layer === 0) {
    // Vent: a craggy mound with chimneys.
    lump(4, 0.92)
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.36 + (random() - 0.5) * 0.12
      const h = 0.9 + random() * 0.35 - Math.abs(i - 1) * 0.2
      m.tube([[x, 0.3, 0], [x * 1.05, h * 0.8, 0.05], [x * 1.1, h + 0.12, 0.05]], (u) => 0.21 - 0.09 * u + (u > 0.86 ? 0.05 : 0), (u) => (u > 0.92 ? SLOT.dark : u > 0.8 ? SLOT.glow : SLOT.body), 0, undefined, 0, 14)
    }
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + random() * Math.PI
      m.tube([spin(0.7, a), spin(1, a + 0.1), spin(1.15 + random() * 0.25, a + (random() - 0.5) * 0.5)], (u) => 0.05 * (1 - u * 0.8), SLOT.second, 0.1, [0, 1, 0], i, 8)
    }
  } else if (layer === 1) {
    // Glow garden: lamps on bending stalks.
    lump(2, 0.6)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + random() * 0.3
      const r = 0.95 + random() * 0.6
      m.tube([spin(0.45, a, 0.1), spin(r * 0.75, a + 0.25, 0.15), spin(r, a + 0.1, 0.1)], (u) => 0.05 - u * 0.025, SLOT.second, 0.12, [-Math.sin(a), Math.cos(a), 0], i, 10)
      m.ball(spin(r, a + 0.1, 0.1), 0.1 + random() * 0.1, SLOT.glow, 0)
    }
  } else if (layer === 2) {
    // Fans that open into the current.
    lump(1, 0.5)
    for (let k = 0; k < 4; k++) {
      const turn = (k / 4) * Math.PI * 2 + random()
      const size = 0.8 + random() * 0.5
      m.grid(22, 7, (u, w) => {
        const a = turn + (u - 0.5) * 1.7
        const r = 0.35 + w * size * (0.86 + 0.14 * Math.sin(u * 40))
        return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.15 * k - 0.25 + Math.sin(u * 14 + k) * 0.08 * w)
      }, (u, w) => (w > 0.88 ? SLOT.glow : Math.abs(Math.sin(u * 33)) > 0.8 ? SLOT.base : SLOT.second), { sway: (u, w) => [new Vector3(0.05 * w, 0.07 * w, 0.05 * w), u * 4 + k] })
    }
  } else if (layer === 3) {
    // Chains of round algae cells.
    lump(1, 0.42)
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + random() * 0.3
      let [x, y] = [Math.cos(a) * 0.36, Math.sin(a) * 0.36]
      const links = 5 + Math.floor(random() * 4)
      const bend = (random() - 0.5) * 0.4
      for (let k = 0; k < links; k++) {
        const r = 0.135 - k * 0.008
        m.ball([x, y, 0.1], r, k % 4 === 3 ? SLOT.glow : SLOT.second, 0.012 * k, i + k * 0.4)
        a += bend * 0.5
        x += Math.cos(a) * r * 1.75
        y += Math.sin(a) * r * 1.75
      }
    }
  } else {
    // A raft of clear bubbles.
    m.ball([0, 0, 0], 0.78, SLOT.body)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + random() * 0.4
      const r = 0.2 + random() * 0.24
      m.ball(spin(0.74 + r * 0.55, a, (random() - 0.5) * 0.3), r, SLOT.body)
    }
  }
  return m.build()
}

export function RockView({ rock }: { rock: Rock }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => rockGeometry(rock.id, rock.layer), [rock.id, rock.layer])
  const material = useMemo(() => {
    const layer = LAYERS[rock.layer]
    const mix = (a: string, b: string, t: number) => `#${new Color(a).lerp(new Color(b), t).getHexString()}`
    const design = starterDesign()
    const bubbles = rock.layer === 4
    design.body.skin = bubbles ? 2 : 1
    design.paint = {
      base: bubbles ? mix(layer.mid, layer.accent, 0.35) : mix(layer.low, layer.mid, 0.72),
      second: mix(layer.mid, layer.high, 0.22),
      belly: bubbles ? mix(layer.low, layer.mid, 0.6) : mix(layer.low, layer.mid, 0.25),
      trim: [mix(layer.mid, layer.high, 0.3), '#3bb8a8', '#ff8fa3', '#8fcf4a', layer.accent][rock.layer],
      glow: layer.accent, pattern: bubbles ? 0 : 5, scale: 0.6, strength: 0.7, clear: 0.4,
    }
    const m = creatureMaterial(design)
    m.uniforms.uInside.value = [-1, -1, -1, -1]
    return m
  }, [rock.layer])
  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])
  useFrame(() => {
    const place = getSim().seen(rock)
    mesh.current?.position.set(place.x, place.y, -0.2)
    mesh.current?.scale.setScalar(rock.size)
  })
  return (
    <mesh ref={mesh} geometry={geometry} material={material}>
      <mesh geometry={geometry} material={inkOf(material)} />
    </mesh>
  )
}

/** A sleeping cyst: a plated ball that shows a bright crack for every dash it has taken. */
export function PodView({ pod }: { pod: Pod }) {
  const group = useRef<Group>(null)
  const { shell, cracks } = useMemo(() => {
    const random = seeded(pod.id * 17)
    const m = new Mesher()
    m.ball([0, 0, 0], 0.86, SLOT.body)
    // Plates in a spiral, each a low bump.
    for (let i = 0; i < 26; i++) {
      const y = 1 - (i / 25) * 2
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.4
      m.ball([Math.cos(a) * r * 0.74, y * 0.74, Math.sin(a) * r * 0.74], 0.27, i % 3 ? SLOT.body : SLOT.second)
    }
    const line = (turn: number) => {
      const c = new Mesher()
      const points: V3[] = Array.from({ length: 8 }, (_, i) => {
        const t = -1 + (i / 7) * 2
        const off = (random() - 0.5) * 0.34
        const [x, y] = [t * 0.92, off]
        return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), Math.sqrt(Math.max(0, 1.05 - t * t * 0.86))]
      })
      c.tube(points, (u) => 0.085 * Math.sin(Math.PI * u) + 0.012, SLOT.glow, 0, undefined, 0, 40)
      return c.build()
    }
    const turn = random() * 3
    return { shell: m.build(), cracks: [line(turn), line(turn + 1.25)] }
  }, [pod.id])
  const material = useMemo(() => {
    const design = starterDesign()
    design.body.skin = 4
    design.paint = { base: '#c98f4e', second: '#8a5733', belly: '#8c6242', trim: '#ffb02e', glow: '#fff0a0', pattern: 0, scale: 0.6, strength: 0.6, clear: 0 }
    const m = creatureMaterial(design)
    m.uniforms.uInside.value = [-1, -1, -1, -1]
    return m
  }, [])
  useEffect(() => () => {
    shell.dispose()
    cracks.forEach((g) => g.dispose())
    material.dispose()
  }, [shell, cracks, material])
  useFrame(() => {
    if (!group.current) return
    const sim = getSim()
    const place = sim.seen(pod)
    const since = sim.time - pod.hitAt
    const jolt = since < 0.5 ? Math.sin(since * 40) * (0.5 - since) * 0.5 : 0
    // Something inside stirs now and then.
    const stir = Math.max(0, Math.sin(sim.now * 0.9 + pod.id) - 0.8) * Math.sin(sim.now * 30) * 0.5
    group.current.position.set(place.x, place.y, 0)
    group.current.rotation.set(0, 0, Math.sin(sim.now * 0.4 + pod.id) * 0.3 + stir + jolt)
    group.current.scale.set(pod.size * (1 + jolt * 0.5), pod.size * (1 - jolt * 0.5), pod.size)
    group.current.children[1].visible = pod.hits > 0
    group.current.children[2].visible = pod.hits > 1
  })
  return (
    <group ref={group}>
      <mesh geometry={shell} material={material}>
        <mesh geometry={shell} material={inkOf(material)} />
      </mesh>
      {cracks.map((geometry, i) => <mesh key={i} geometry={geometry} material={material} />)}
    </group>
  )
}

/** A bubble carrying another species' gene. */
export function GeneView({ gene }: { gene: Gene }) {
  const group = useRef<Group>(null)
  const bubble = useMemo(() => bubbleMaterial(), [])
  const strand = useMemo(() => {
    const m = new Mesher()
    for (const side of [0, Math.PI]) {
      const points: V3[] = Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.5 + side) * 0.17, (i - 7.5) * 0.055, Math.sin(i * 0.5 + side) * 0.17])
      m.tube(points, () => 0.035, side ? SLOT.second : SLOT.glow, 0, undefined, 0, 40)
    }
    for (let i = 1; i < 15; i += 2) {
      const [c, s, y] = [Math.cos(i * 0.5) * 0.17, Math.sin(i * 0.5) * 0.17, (i - 7.5) * 0.055]
      m.tube([[c, y, s], [0, y, 0], [-c, y, -s]], () => 0.02, SLOT.white, 0, undefined, 0, 4)
    }
    return m.build()
  }, [])
  const material = useMemo(() => creatureMaterial(starterDesign()), [])
  useFrame(({ clock }) => {
    if (!group.current) return
    group.current.position.set(gene.x, gene.y + Math.sin(clock.elapsedTime * 2) * 0.1, 0.3)
    group.current.children[0].rotation.set(0.3, clock.elapsedTime * 1.6, 0.4)
    group.current.children[1].scale.setScalar(1 + 0.06 * Math.sin(clock.elapsedTime * 4))
  })
  return (
    <group ref={group}>
      <mesh geometry={strand} material={material} />
      <mesh material={bubble}>
        <sphereGeometry args={[0.62, 32, 20]} />
      </mesh>
    </group>
  )
}

const bubbleMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec3 vN; void main() { float r = pow(1.0 - abs(vN.z), 2.2);
      float s = pow(max(0.0, dot(vN, normalize(vec3(-0.5, 0.7, 0.5)))), 30.0); gl_FragColor = vec4(1.0, 0.96, 0.8, 0.08 + r * 0.75 + s); }`,
  })

const MAX_POPS = 100
const helper = new Object3D()
const tint = new Color()
const MARKS = { eat: 0, hit: 1, burst: 2, gene: 3, spark: 3, call: 4, bubble: 5, alert: 6 }
const MARK_COLORS = { eat: '#ffe9a8', hit: '#ff6a4a', burst: '#ffb02e', gene: '#d9ee7c', spark: '#8ffbe0', call: '#fff3d6', bubble: '#eafff6', alert: '#ff5a3c' }

/** Drawn marks where something was eaten, hit, burst or called: crumbs, stars, dashes and waves. */
export function Pops() {
  const mesh = useRef<InstancedMesh>(null)
  const { geometry, material, facts, colors } = useMemo(() => {
    const g = new PlaneGeometry(2, 2)
    const f = new InstancedBufferAttribute(new Float32Array(MAX_POPS * 3), 3)
    g.setAttribute('aFacts', f)
    const c = new InstancedBufferAttribute(new Float32Array(MAX_POPS * 3), 3)
    g.setAttribute('aColor', c)
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `attribute vec3 aFacts, aColor; varying vec3 vFacts, vColor; varying vec2 vP;
        void main() { vP = position.xy; vFacts = aFacts; vColor = aColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vFacts, vColor; varying vec2 vP;
        // Each shape is a distance: below zero is inside, and a thin band outside is ink.
        void main() {
          float r = length(vP), a = atan(vP.y, vP.x) / 6.2832 + vFacts.z, age = vFacts.y, d = 1.0;
          float go = 1.0 - (1.0 - age) * (1.0 - age);
          if (vFacts.x < 0.5) { float s = (fract(a * 7.0) - 0.5) * r * 0.9; d = length(vec2(s, r - 0.25 - 0.55 * go)) - 0.1 * (1.0 - age); }
          else if (vFacts.x < 1.5) { float s = abs(fract(a * 9.0) - 0.5) * 2.0; d = max(r - mix(0.4, 0.92, s) * (0.5 + 0.5 * go), mix(0.0, 0.8, age) * (0.7 + 0.3 * s) - r); }
          else if (vFacts.x < 2.5) { float n = floor(a * 11.0); float s = (fract(a * 11.0) - 0.5) * r * 0.57; float far = 0.35 + 0.5 * go * (0.7 + 0.3 * sin(n * 5.0)); d = length(vec2(s, r - far)) - (0.07 + 0.05 * sin(n * 3.0)) * (1.0 - age); }
          else if (vFacts.x < 3.5) { float s = abs(fract(a * 14.0) - 0.5) * r * 0.45; d = max(s - 0.03 * (1.0 - age), abs(r - 0.35 - 0.5 * go) - 0.13 * (1.0 - age)); }
          else if (vFacts.x > 5.5) { vec2 q = vP / (0.8 + 0.3 * sin(min(1.0, age * 5.0) * 2.2)); float w = 0.12 + 0.13 * clamp(q.y * 0.9 + 0.2, 0.0, 1.0); d = min(max(abs(q.x) - w, abs(q.y - 0.3) - 0.5), length(q + vec2(0.0, 0.62)) - 0.19); if (age > 0.85) discard; }
          else if (vFacts.x > 4.5) { float shine = length(vP - vec2(-0.28, 0.3)) - 0.13; d = min(abs(r - 0.62 - 0.2 * go) - 0.09 * (1.0 - age), shine + age * 0.2); }
          else { float w = min(abs(r - 0.92 * go), min(abs(r - 0.92 * go + 0.13), abs(r - 0.92 * go + 0.26))); d = max(w - 0.016 * (1.0 - age), abs(fract(a * 3.0) - 0.5) - 0.36); }
          float ink = vFacts.x > 5.5 ? 0.1 : 0.03 * (1.0 - age * age);
          if (d > ink || age >= 1.0) discard;
          gl_FragColor = vec4(d > 0.0 ? vec3(0.03, 0.012, 0.025) : vColor, 1.0);
          #include <colorspace_fragment>
        }`,
    })
    return { geometry: g, material: m, facts: f, colors: c }
  }, [])
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    sim.pops.forEach((pop, i) => {
      const age = Math.min(1, (sim.time - pop.at) * (pop.kind === 'eat' ? 2.4 : pop.kind === 'bubble' ? 1.1 : pop.kind === 'alert' ? 1.2 : 1.7))
      helper.position.set(pop.x, pop.y + (pop.kind === 'bubble' ? age * 0.45 : 0), pop.kind === 'bubble' ? -0.6 : 0.9)
      helper.scale.setScalar(pop.size * (pop.kind === 'eat' ? 0.75 : pop.kind === 'call' ? 1.2 : 1.35))
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
      tint.set(MARK_COLORS[pop.kind]).toArray(colors.array, i * 3)
      facts.setXYZ(i, MARKS[pop.kind], age, (pop.id * 0.37) % 1)
    })
    mesh.current.count = sim.pops.length
    mesh.current.instanceMatrix.needsUpdate = true
    facts.needsUpdate = true
    colors.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geometry, material, MAX_POPS]} frustumCulled={false} />
}

const SPECKS = 260

/** Drifting specks. They streak past while rising. */
export function Specks() {
  const { geometry, material } = useMemo(() => {
    const random = seeded(5)
    const spots = new Float32Array(SPECKS * 3)
    for (let i = 0; i < SPECKS * 3; i++) spots[i] = random()
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(spots, 3))
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: water.uTime, uSky: water.uSky, uCam: { value: new Vector3() }, uDrop: { value: 0 } },
      vertexShader: /* glsl */ `uniform float uTime, uDrop; uniform vec3 uCam; varying float vA;
        void main() { vec3 box = vec3(30.0, 18.0, 14.0);
        vec3 p = position * box + vec3(sin(uTime * 0.3 + position.y * 20.0) * 0.5, uTime * 0.12 - uDrop, 0.0);
        p.xy = mod(p.xy - uCam.xy, box.xy) - box.xy * 0.5 + uCam.xy; p.z = position.z * box.z - 10.0;
        vA = 0.25 + 0.55 * position.x; vec4 v = viewMatrix * vec4(p, 1.0);
        gl_PointSize = (14.0 + 34.0 * fract(position.y * 7.0)) / -v.z * 3.0; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `uniform vec3 uSky; varying float vA; void main() { float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uSky, smoothstep(0.5, 0.1, d) * vA * 0.5); }`,
    })
    return { geometry: g, material: m }
  }, [])
  useFrame(({ camera }, delta) => {
    material.uniforms.uCam.value.copy(camera.position)
    material.uniforms.uDrop.value += delta * Math.sin(getSim().rising * Math.PI) * 26
  })
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
