import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Object3D, ShaderMaterial, Vector3,
  type Group, type InstancedMesh, type Mesh,
} from 'three'
import type { PartType } from '../creature/design'
import { creatureMaterial, water } from '../creature/material'
import { Mesher, SLOT, type V3 } from '../creature/mesher'
import { partShape } from '../creature/parts'
import { seeded } from '../creature/random'
import { starterDesign } from '../creature/design'
import { getGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { getSim, type Gene, type Rock } from '../sim/sim'

const MAX_FOOD = 160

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

/** Food needs a simple lit material that works with instancing. */
function FoodKind({ kind }: { kind: 'plant' | 'meat' }) {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const geometry = useMemo(() => (kind === 'plant' ? leafGeometry() : meatGeometry()), [kind])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...water, uA: { value: new Color(kind === 'plant' ? '#a4e34a' : '#ff4d5e') }, uB: { value: new Color(kind === 'plant' ? '#fbffb0' : '#ffd2bf') } },
        vertexShader: /* glsl */ `attribute float aSlot; varying float vSlot; varying vec3 vN;
          void main() { vSlot = aSlot; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform vec3 uA, uB, uSky; varying float vSlot; varying vec3 vN;
          void main() { vec3 n = normalize(vN); float l = 0.5 + 0.5 * dot(n, normalize(vec3(-0.3, 1.0, 0.7)));
          bool core = vSlot > 1.5 && vSlot < 3.5; vec3 c = core ? uB : uA * (0.62 + 0.6 * l);
          c += (uSky * 0.4 + uB * 0.25) * pow(1.0 - max(0.0, n.z), 2.0); gl_FragColor = vec4(c, 1.0);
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
      if (f.kind !== kind || i >= MAX_FOOD) continue
      helper.position.set(f.x, f.y + Math.sin(sim.time * 1.6 + f.id) * 0.06, 0)
      helper.rotation.set(0, 0, sim.time * 0.5 + f.id)
      helper.scale.setScalar(f.size * (1 + 0.08 * Math.sin(sim.time * 3 + f.id)))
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
  </>
)

/** A rounded stone with soft growths, built from the rock's own number. */
function rockGeometry(seed: number) {
  const random = seeded(seed * 31)
  const m = new Mesher()
  m.ball([0, 0, -0.1], [1, 0.84, 0.8], SLOT.body)
  for (let i = 0; i < 3; i++) m.ball([(random() - 0.5) * 1.3, (random() - 0.5) * 1.1, -0.1], 0.35 + random() * 0.25, SLOT.body)
  for (let i = 0; i < 15; i++) {
    const a = random() * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const h = 0.35 + random() * 0.65
    const lean = (random() - 0.5) * 0.5
    const at = (r: number, l = 0): V3 => [c * r - s * l, s * r * 0.86 + c * l, 0.1 + random() * 0.05]
    const bulb = random() < 0.35
    m.tube([at(0.72), at(0.95 + h * 0.4, lean * 0.4), at(0.95 + h, lean)], (u) => 0.055 * (1 - u * 0.75), bulb ? SLOT.base : SLOT.second, 0.13, [-s, c, 0], i, 10)
    if (bulb) m.ball(at(0.95 + h, lean), 0.09, SLOT.glow)
  }
  return m.build()
}

export function RockView({ rock }: { rock: Rock }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => rockGeometry(rock.id), [rock.id])
  const material = useMemo(() => {
    const layer = LAYERS[getGame().layer]
    const design = starterDesign()
    const dull = new Color(layer.low).lerp(new Color(layer.mid), 0.6)
    design.paint = { base: `#${dull.getHexString()}`, second: `#${new Color(layer.mid).lerp(new Color(layer.high), 0.12).getHexString()}`, glow: layer.accent, pattern: 5, scale: 0.6 }
    const m = creatureMaterial(design)
    m.uniforms.uCore.value = [new Vector3(99, 0, 0), new Vector3(99, 0, 0), new Vector3(99, 0, 0)]
    return m
  }, [])
  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])
  useFrame(() => {
    mesh.current?.position.set(rock.x, rock.y, -0.2)
    mesh.current?.scale.setScalar(rock.size)
  })
  return <mesh ref={mesh} geometry={geometry} material={material} />
}

const partGeometry = new Map<PartType, BufferGeometry>()
function floatingPart(type: PartType) {
  let geometry = partGeometry.get(type)
  if (!geometry) partGeometry.set(type, (geometry = partShape(type, 0).build()))
  return geometry
}

export function GeneView({ gene }: { gene: Gene }) {
  const group = useRef<Group>(null)
  const material = useMemo(() => creatureMaterial(getGame().design), [])
  const bubble = useMemo(() => bubbleMaterial(), [])
  useFrame(({ clock }) => {
    if (!group.current) return
    group.current.position.set(gene.x, gene.y + Math.sin(clock.elapsedTime * 2) * 0.1, 0.3)
    group.current.children[0].rotation.y = clock.elapsedTime * 1.6
    group.current.children[1].scale.setScalar(1 + 0.06 * Math.sin(clock.elapsedTime * 4))
  })
  return (
    <group ref={group}>
      <mesh geometry={floatingPart(gene.part)} material={material} scale={0.6} position={[0, -0.18, 0]} />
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

/** Rings that flash where something was eaten, hit or burst. */
export function Pops() {
  const mesh = useRef<InstancedMesh>(null)
  const helper = useMemo(() => new Object3D(), [])
  const tint = useMemo(() => new Color(), [])
  useFrame(() => {
    if (!mesh.current) return
    const sim = getSim()
    sim.pops.forEach((pop, i) => {
      const age = Math.min(1, (sim.time - pop.at) * 1.8)
      helper.position.set(pop.x, pop.y, 0.9)
      helper.scale.setScalar(pop.size * (0.3 + age * (pop.kind === 'eat' ? 0.5 : 1.3)))
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
      mesh.current!.setColorAt(i, tint.set(pop.kind === 'hit' ? '#ff6a4a' : '#ffe9a8').multiplyScalar((1 - age) ** 2))
    })
    mesh.current.count = sim.pops.length
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 60]} frustumCulled={false}>
      <ringGeometry args={[0.78, 1, 40]} />
      <meshBasicMaterial transparent blending={AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  )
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
