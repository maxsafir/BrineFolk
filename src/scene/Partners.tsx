import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, Color, Object3D, ShaderMaterial, Vector3, type Group, type InstancedMesh } from 'three'
import type { Body } from '../creature/design'
import { water } from '../creature/material'
import { normalAt, pointAt } from '../creature/surface'
import { PARTNERS, PARTNER_IDS, type PartnerId } from '../game/partners'
import { getSim } from '../sim/sim'

const beadMaterial = (color: string) =>
  new ShaderMaterial({
    uniforms: { ...water, uColor: { value: new Color(color) } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main() { vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uColor, uSky; varying vec3 vN; varying vec3 vV; void main() { float f = max(0.0, dot(normalize(vN), vV));
      vec3 c = uColor * (0.55 + 0.5 * f) + uColor * 0.5 * pow(1.0 - f, 2.0) + vec3(1.0) * pow(f, 24.0) * 0.6;
      gl_FragColor = vec4(mix(c, c + uSky * 0.12, 0.5), 1.0);
      #include <colorspace_fragment>
      }`,
  })

const COUNT = 9
const UP = new Vector3(0, 1, 0)

/** One kind of guest, scattered over the skin of its host. */
function Coat({ kind, body }: { kind: PartnerId; body: Body }) {
  const mesh = useRef<InstancedMesh>(null)
  const material = useMemo(() => beadMaterial(PARTNERS[kind].color), [kind])
  const helper = useMemo(() => new Object3D(), [])
  const seed = PARTNER_IDS.indexOf(kind)
  const spots = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const t = 0.12 + ((i * 0.618 + seed * 0.23) % 1) * 0.72
        const a = i * 2.4 + seed * 1.1
        return { at: pointAt(body, t, a), out: normalAt(body, t, a, new Vector3()) }
      }),
    [body, seed],
  )
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const time = clock.elapsedTime
    spots.forEach(({ at, out }, i) => {
      helper.quaternion.setFromUnitVectors(UP, out)
      const wave = Math.sin(time * 7 + i)
      helper.position.copy(at).addScaledVector(out, 0.03)
      if (kind === 'rowers') {
        helper.rotateZ(0.5 + wave * 0.35)
        helper.scale.set(0.035, 0.2, 0.035)
      } else if (kind === 'greens') helper.scale.setScalar(0.085)
      else if (kind === 'lamps') helper.scale.setScalar(0.06 + 0.02 * wave)
      else if (kind === 'guards') helper.scale.set(0.05, 0.13, 0.05)
      else helper.scale.set(0.095, 0.045, 0.095)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} material={material} frustumCulled={false}>
      <sphereGeometry args={[1, 14, 10]} />
    </instancedMesh>
  )
}

export const Coats = ({ partners, body }: { partners: readonly PartnerId[]; body: Body }) => partners.map((kind) => <Coat key={kind} kind={kind} body={body} />)

const BALL: Body = { length: 0.9, flat: 1, width: [0.3, 0.42, 0.45, 0.45, 0.42, 0.3], curve: [0, 0, 0, 0, 0, 0], skin: 0 }

/** The guest that drifts by: a little glowing colony. */
export function GuestView() {
  const group = useRef<Group>(null)
  const halo = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: new Color() }, uTime: water.uTime },
        vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vP; void main() { float d = length(vP);
          float ring = smoothstep(0.05, 0.0, abs(d - 0.62 - 0.04 * sin(uTime * 3.0)));
          gl_FragColor = vec4(uColor, pow(max(0.0, 1.0 - d), 2.0) * 0.7 + ring * 0.5); }`,
      }),
    [],
  )
  const { guest } = getSim().tides
  const kind = guest?.kind
  useFrame(({ clock }) => {
    const now = getSim().tides.guest
    if (!group.current) return
    group.current.visible = !!now
    if (!now) return
    halo.uniforms.uColor.value.set(PARTNERS[now.kind].color)
    const place = getSim().seen(now)
    group.current.position.set(place.x, place.y, 0.2)
    group.current.children[1].rotation.set(clock.elapsedTime * 0.5, clock.elapsedTime * 0.8, 0)
  })
  return (
    <group ref={group}>
      <mesh material={halo}>
        <circleGeometry args={[1, 40]} />
      </mesh>
      <group scale={0.7}>{kind && <Coat key={kind} kind={kind} body={BALL} />}</group>
    </group>
  )
}
