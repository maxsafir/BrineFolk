import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, Color, DoubleSide, Object3D, ShaderMaterial, Vector3, type Group, type InstancedMesh, type Mesh } from 'three'
import { water } from '../creature/material'
import { Mesher, SLOT } from '../creature/mesher'
import { getGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { CLOSED } from '../sim/calls'
import { getSim } from '../sim/sim'
import { BEAM_GAP, BEAM_HALF } from '../sim/wonders'

/** A soft round glow, used by sparks, vents and clouds. */
const glowMaterial = (color: string, strength: number, core: number) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color(color) }, uStrength: { value: strength }, uCore: { value: core }, uTime: water.uTime },
    vertexShader: /* glsl */ `varying vec2 vP; varying float vSeed; void main() { vP = position.xy;
      vSeed = instanceMatrix[3].x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uStrength, uTime, uCore; varying vec2 vP; varying float vSeed;
      void main() { float d = length(vP); float a = atan(vP.y, vP.x);
      float ray = 0.8 + 0.2 * sin(a * 5.0 + uTime * 1.5 + vSeed * 3.0) * smoothstep(0.1, 0.5, d);
      float core = smoothstep(0.2, 0.08, d) * uCore;
      gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.6), min(1.0, pow(max(0.0, 1.0 - d), 3.0) * ray + core * 0.5) * uStrength);
      #include <colorspace_fragment>
      }`,
  })

function Sparks() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const material = useMemo(() => glowMaterial('#8ffbe0', 1, 1), [])
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    sim.wonders.sparks.forEach((spark, i) => {
      helper.position.set(spark.x, spark.y + Math.sin(sim.time * 1.4 + spark.id) * 0.18, 0.2)
      helper.scale.setScalar(1.25 + 0.18 * Math.sin(sim.time * 3 + spark.id))
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.count = sim.wonders.sparks.length
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 12]} material={material} frustumCulled={false}>
      <circleGeometry args={[1, 32]} />
    </instancedMesh>
  )
}

/** Hot shimmering plumes above the vents that are breathing. */
function Plumes() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const material = useMemo(() => glowMaterial('#ff9d4d', 0.55, 0), [])
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    let i = 0
    for (const rock of sim.rocks) {
      const power = sim.wonders.ventPower(rock.id, sim.time)
      if (!power) continue
      for (let k = 0; k < 9 && i < 100; k++) {
        const up = (sim.time * 0.9 + k / 9) % 1
        helper.position.set(rock.x + Math.sin(up * 7 + rock.id + k) * 0.25 * up, rock.y + rock.size * (1.2 + up * 2.8), -0.1)
        helper.scale.setScalar(rock.size * (0.45 + up * 1.5) * power * Math.min(1, (1 - up) * 2.5))
        helper.updateMatrix()
        mesh.current.setMatrixAt(i++, helper.matrix)
      }
    }
    mesh.current.count = i
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 100]} material={material} frustumCulled={false}>
      <circleGeometry args={[1, 24]} />
    </instancedMesh>
  )
}

const STREAKS = 90

/** Long soft lines that slide along with the currents. */
function Currents() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const spots = useMemo(() => Array.from({ length: STREAKS }, () => ({ x: (Math.random() - 0.5) * 34, y: (Math.random() - 0.5) * 20, z: -Math.random() * 3 })), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; void main() { float a = sin(vUv.x * 3.1416) * (1.0 - abs(vUv.y - 0.5) * 2.0); gl_FragColor = vec4(1.0, 0.88, 0.74, a * 0.34); }`,
      }),
    [],
  )
  useFrame(({ camera }, delta) => {
    if (!mesh.current) return
    const sim = getSim()
    spots.forEach((spot, i) => {
      const flow = sim.wonders.flow(spot.x, spot.y, sim.time)
      if (getGame().mode === 'play') {
        spot.x += flow.x * delta * 1.7
        spot.y += flow.y * delta * 1.7
      }
      if (Math.abs(spot.x - camera.position.x) > 17) spot.x = camera.position.x - Math.sign(spot.x - camera.position.x) * 16.5
      if (Math.abs(spot.y - camera.position.y) > 10) spot.y = camera.position.y - Math.sign(spot.y - camera.position.y) * 9.5
      const speed = Math.hypot(flow.x, flow.y)
      helper.position.set(spot.x, spot.y, spot.z)
      helper.rotation.z = Math.atan2(flow.y, flow.x)
      helper.scale.set(speed * 1.15, 0.045 + speed * 0.012, 1)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, STREAKS]} material={material} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  )
}

/** A virus that hunts cells: a faceted head, a neck and thin legs. */
function virusGeometry() {
  const m = new Mesher()
  m.grid(2, 6, (u, w) => {
    const r = u === 0 || u === 1 ? 0.02 : 0.17
    const a = w * Math.PI * 2
    return new Vector3(Math.cos(a) * r, 0.36 + u * 0.36, Math.sin(a) * r)
  }, SLOT.base)
  m.tube([[0, 0.4, 0], [0, 0.25, 0], [0, 0.08, 0]], (s) => 0.04 + (Math.sin(s * 40) > 0 ? 0.012 : 0), SLOT.second, 0, undefined, 0, 12)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    m.tube([[0, 0.12, 0], [Math.cos(a) * 0.2, 0.22, Math.sin(a) * 0.2], [Math.cos(a) * 0.3, -0.04, Math.sin(a) * 0.3]], () => 0.014, SLOT.glow, 0.02, [Math.cos(a), 0, Math.sin(a)], a, 6)
  }
  return m.build()
}

function Viruses() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const geometry = useMemo(virusGeometry, [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: water,
        vertexShader: `attribute float aSlot; varying float vSlot; varying vec3 vN; void main() { vSlot = aSlot; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uSky; varying float vSlot; varying vec3 vN; void main() {
          vec3 n = normalize(vN); float l = 0.55 + 0.45 * dot(n, normalize(vec3(-0.3, 1.0, 0.6)));
          vec3 c = vSlot < 0.5 ? vec3(0.42, 0.05, 0.32) : vSlot < 1.5 ? vec3(0.85, 0.2, 0.4) : vec3(0.2, 0.03, 0.2);
          gl_FragColor = vec4(c * (0.6 + l) + uSky * 0.35 * pow(1.0 - abs(n.z), 2.0), 1.0);
          #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    sim.wonders.viruses.forEach((v, i) => {
      const place = sim.seen(v)
      helper.position.set(place.x, place.y, 0.35)
      helper.rotation.set(0, sim.time * (v.grip ? 0 : 0.8) + v.id, 0)
      helper.rotation.order = 'ZYX'
      helper.rotation.z = v.angle + Math.PI
      helper.scale.setScalar(v.grip ? 0.62 : 0.72)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.count = sim.wonders.viruses.length
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geometry, material, 20]} frustumCulled={false} />
}

function Beams() {
  const group = useRef<Group>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: water.uTime },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; void main() { float x = abs(vUv.x - 0.5) * 2.0;
          float a = (1.0 - x) * 0.5 + smoothstep(1.0, 0.9, x) * 0.12; a *= 0.72 + 0.28 * sin(vUv.x * 24.0 + uTime * 1.2) * sin(vUv.x * 9.0 - uTime * 0.7);
          gl_FragColor = vec4(1.0, 0.95, 0.7, a * (0.12 + vUv.y * 0.3)); }`,
      }),
    [],
  )
  useFrame(({ camera }) => {
    if (!group.current) return
    const { time } = getSim()
    const shift = time * 0.35 + Math.sin(time * 0.21) * 2 + BEAM_GAP / 2
    const first = Math.round((camera.position.x - shift) / BEAM_GAP)
    group.current.children.forEach((beam, i) => beam.position.set((first + i - 1) * BEAM_GAP + shift, camera.position.y, 0.6))
  })
  return (
    <group ref={group}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={material}>
          <planeGeometry args={[BEAM_HALF * 2, 26]} />
        </mesh>
      ))}
    </group>
  )
}

function Clouds() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: water.uTime },
        vertexShader: `varying vec2 vP; varying float vS; void main() { vP = position.xy; vS = instanceMatrix[3].x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vP; varying float vS; void main() { float d = length(vP + 0.12 * vec2(sin(vP.y * 7.0 + uTime + vS), cos(vP.x * 6.0 + uTime * 1.3)));
          gl_FragColor = vec4(mix(vec3(0.75, 0.95, 0.25), vec3(0.3, 0.55, 0.15), d), smoothstep(1.0, 0.45, d) * 0.4); }`,
      }),
    [],
  )
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    let i = 0
    for (const cloud of sim.clouds) {
      const age = sim.time - cloud.at
      const size = cloud.size * Math.min(1, age * 2.5) * Math.min(1, (4.5 - age) * 1.4)
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + age * 0.3
        helper.position.set(cloud.x + Math.cos(a) * size * 0.35, cloud.y + Math.sin(a) * size * 0.35, 0.5 + k * 0.05)
        helper.scale.setScalar(Math.max(0.01, size * 0.78))
        helper.updateMatrix()
        mesh.current.setMatrixAt(i++, helper.matrix)
      }
    }
    mesh.current.count = i
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 24]} material={material} frustumCulled={false}>
      <circleGeometry args={[1, 32]} />
    </instancedMesh>
  )
}

/** The dotted ring that closes while a new species is studied. */
function StudyRing() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: { uDone: { value: 0 } },
        vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uDone; varying vec2 vP; void main() { float turn = fract(atan(vP.x, vP.y) / 6.2832 + 1.0);
          float dash = step(0.35, fract(turn * 36.0)); float on = step(turn, uDone);
          float d = abs(length(vP) - 0.95); gl_FragColor = vec4(1.0, 0.96, 0.82, smoothstep(0.04, 0.02, d) * mix(dash * 0.35, 1.0, on)); }`,
      }),
    [],
  )
  useFrame(() => {
    if (!mesh.current) return
    const { study } = getSim()
    mesh.current.visible = !!study && !getSim().calls.duet && getGame().mode === 'play'
    if (!study) return
    const place = getSim().seen(study.cell)
    mesh.current.position.set(place.x, place.y, 1)
    mesh.current.scale.setScalar(study.cell.scale * 1.5 + 0.35)
    material.uniforms.uDone.value = study.done
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={5}>
      <circleGeometry args={[1, 64]} />
    </mesh>
  )
}

/** During a duet, a ring closes on a dotted mark around the creature. Call when they meet. */
function DuetRing() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: { uRing: { value: 1 }, uHits: { value: 0 } },
        vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uRing, uHits; varying vec2 vP; void main() { float r = length(vP), a = atan(vP.x, vP.y) / 6.2832 + 0.5;
          float close = step(uRing, ${CLOSED.toFixed(2)});
          float ring = smoothstep(0.05, 0.035, abs(r - (0.4 + 0.52 * max(0.0, uRing))));
          float edge = smoothstep(0.075, 0.06, abs(r - (0.4 + 0.52 * max(0.0, uRing))));
          float mark = smoothstep(0.03, 0.018, abs(r - 0.4)) * step(0.4, fract(a * 22.0));
          float third = floor(a * 3.0);
          float won = smoothstep(0.045, 0.03, abs(r - 0.4)) * step(third + 0.5, uHits) * step(0.08, fract(a * 3.0));
          vec3 c = mix(vec3(0.08, 0.04, 0.07), mix(vec3(0.97, 0.92, 0.8), vec3(1.0, 0.69, 0.18), close), max(ring, max(mark, won)));
          if (won > 0.5) c = vec3(0.72, 0.86, 0.34);
          gl_FragColor = vec4(c, max(max(edge, ring), max(mark, won)));
          #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useFrame(() => {
    if (!mesh.current) return
    const { duet } = getSim().calls
    mesh.current.visible = !!duet && getGame().mode === 'play'
    if (!duet) return
    const place = getSim().seen(duet.cell)
    mesh.current.position.set(place.x, place.y, 1.1)
    mesh.current.scale.setScalar(Math.max(1.7, duet.cell.scale * 3))
    material.uniforms.uRing.value = duet.ring
    material.uniforms.uHits.value = duet.hits
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={6} visible={false}>
      <circleGeometry args={[1, 64]} />
    </mesh>
  )
}

const DRAFTS = 18

/** Pen strokes that flow into a sucking mouth. They show how far it reaches, and grow bolder when it catches something. */
function MouthCurrent() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const seeds = useMemo(() => Array.from({ length: DRAFTS }, (_, i) => ({ from: (i * 0.618) % 1, wait: (i * 0.377) % 1 })), [])
  const flow = useRef({ time: 0, power: 0 })
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uPower: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uPower; varying vec2 vUv; void main() { float w = sin(vUv.x * 3.1416) * 0.5; float d = abs(vUv.y - 0.5);
          if (d > w) discard;
          gl_FragColor = vec4(d > w - 0.2 ? vec3(0.05, 0.02, 0.04) : vec3(0.97, 0.92, 0.8), 0.45 + 0.5 * uPower);
          #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useFrame((_, delta) => {
    if (!mesh.current) return
    const sim = getSim()
    const { player } = sim
    const mouths = player.stats.mouths.filter((m) => m.pull)
    mesh.current.visible = mouths.length > 0 && !player.dead && !sim.rising && getGame().mode === 'play'
    if (!mesh.current.visible) return
    const place = sim.seen(player)
    const busy = sim.held || sim.food.some((f) => f.kind !== 'dna' && mouths.some((m) => (f.kind === 'plant' ? m.plants : m.meat) && Math.hypot(f.x - place.x, f.y - place.y) < m.pull + player.scale)) ? 1 : 0
    flow.current.power += (busy - flow.current.power) * Math.min(1, delta * 6)
    flow.current.time += delta * (0.45 + 0.7 * flow.current.power)
    material.uniforms.uPower.value = flow.current.power
    seeds.forEach(({ from, wait }, i) => {
      const mouth = mouths[i % mouths.length]
      const run = (flow.current.time + wait) % 1
      const reach = mouth.pull + mouth.reach * player.scale
      const away = 0.12 + reach * (1 - run) ** 1.3
      const c = Math.cos(place.heading)
      const s = Math.sin(place.heading)
      const side = mouth.y * Math.sign(player.up || 1)
      const x = place.x + (mouth.x * c - side * s) * player.scale
      const y = place.y + (mouth.x * s + side * c) * player.scale
      // A drinking mouth draws from ahead. A whirl mouth spins water in from all around.
      const angle = mouth.sips ? place.heading + (from - 0.5) * 1.9 : from * Math.PI * 2 - run * 2.6
      helper.position.set(x + Math.cos(angle) * away, y + Math.sin(angle) * away, 0.45)
      helper.rotation.z = angle + (mouth.sips ? 0 : 0.75 * (1 - run))
      const fade = Math.sin(run * Math.PI)
      helper.scale.set(fade * (0.42 + 0.2 * run), fade * 0.12, 1)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DRAFTS]} material={material} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  )
}

export function WondersView() {
  const { wonder } = LAYERS[getGame().layer]
  return (
    <>
      {wonder === 'vents' && <Plumes />}
      {wonder === 'sparks' && <Sparks />}
      {wonder === 'currents' && <Currents />}
      {wonder === 'viruses' && <Viruses />}
      {wonder === 'beams' && <Beams />}
      <Clouds />
      <StudyRing />
      <DuetRing />
      <MouthCurrent />
    </>
  )
}
