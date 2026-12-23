import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, MathUtils, ShaderMaterial, Vector2, type Mesh } from 'three'
import { water } from '../creature/material'
import { getGame } from '../game/store'
import { LAYERS } from '../sim/layers'

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.9999, 1.0); }`

const fragmentShader = /* glsl */ `
uniform vec3 uLow, uMid, uHigh, uAccent;
uniform vec2 uMove;
uniform float uTime, uAspect, uDark;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** Soft out-of-focus drops, some of them ring-shaped. */
float drops(vec2 p, float size, float seed) {
  vec2 i = floor(p), f = fract(p) - 0.5;
  float h = hash(i + seed);
  if (h < 0.55) return 0.0;
  vec2 c = (vec2(hash(i + seed + 3.0), hash(i + seed + 7.0)) - 0.5) * 0.3;
  float d = length(f - c), r = size * (0.3 + h * 0.55);
  return smoothstep(r, r * 0.8, d) * (0.45 + 0.55 * smoothstep(r * 0.55, r, d)) * (h - 0.45);
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float y = vUv.y + uMove.y * 0.004 + (noise(p * 2.0 + uMove * 0.02 + uTime * 0.03) - 0.5) * 0.25;
  vec3 color = mix(uLow, uMid, smoothstep(-0.05, 0.55, y));
  color = mix(color, uHigh, smoothstep(0.5, 1.12, y));

  float slant = p.x + p.y * 0.35 + uMove.x * 0.006;
  float rays = noise(vec2(slant * 5.0, uTime * 0.12)) * noise(vec2(slant * 13.0 + 4.0, uTime * 0.2));
  color += uAccent * rays * smoothstep(0.1, 1.1, vUv.y) * (0.62 - uDark * 0.45);

  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 q = p * (2.6 + k * 1.7) + uMove * (0.03 + k * 0.03) + vec2(uTime * 0.02, -uTime * (0.03 + k * 0.015));
    color += mix(uAccent, uHigh, k * 0.4) * drops(q, 0.4, k * 13.0) * (0.3 - k * 0.07);
  }
  float veil = noise(p * 1.4 + uMove * 0.015 + 9.0) * noise(p * 3.1 - uMove * 0.02);
  color = mix(color, uLow, veil * 0.45);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

/** Water behind everything. Its colors drift toward the layer the player is in. */
export function Backdrop() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(() => {
    const layer = LAYERS[getGame().layer]
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTime: water.uTime,
        uLow: { value: new Color(layer.low) },
        uMid: { value: new Color(layer.mid) },
        uHigh: { value: new Color(layer.high) },
        uAccent: { value: new Color(layer.accent) },
        uMove: { value: new Vector2() },
        uAspect: { value: 1.6 },
        uDark: { value: layer.dark },
      },
    })
  }, [])
  const goal = useMemo(() => new Color(), [])

  useFrame(({ camera, viewport }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1)
    const layer = LAYERS[getGame().layer]
    const ease = 1 - Math.exp(-1.6 * delta)
    const u = material.uniforms
    water.uTime.value += delta
    u.uLow.value.lerp(goal.set(layer.low), ease)
    u.uMid.value.lerp(goal.set(layer.mid), ease)
    u.uHigh.value.lerp(goal.set(layer.high), ease)
    u.uAccent.value.lerp(goal.set(layer.accent), ease)
    u.uDark.value = MathUtils.lerp(u.uDark.value, layer.dark, ease)
    u.uMove.value.set(camera.position.x, camera.position.y)
    u.uAspect.value = viewport.aspect
    water.uSky.value.copy(u.uHigh.value)
    water.uDeep.value.copy(u.uLow.value)
    water.uFog.value.copy(u.uMid.value)
  })

  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-10}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}
