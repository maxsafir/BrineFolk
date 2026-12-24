import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, MathUtils, ShaderMaterial, Vector2, type Mesh } from 'three'
import { water } from '../creature/material'
import { getGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { getSim } from '../sim/sim'
import { stage } from './stage'

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.9999, 1.0); }`

/**
 * Painted scenery in flat cut-out shapes, three deep. Every layer of water has
 * its own: chimneys, lamp threads, red tides, algae chains, the rippling surface.
 */
const fragmentShader = /* glsl */ `
uniform vec3 uLow, uMid, uHigh, uAccent;
uniform vec2 uMove;
uniform float uTime, uAspect, uShow, uDot, uRush;
uniform int uKind;
uniform float uPulse;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** Pen dots, denser where a is higher. */
float dots(float a) {
  vec2 p = mat2(0.8, -0.6, 0.6, 0.8) * gl_FragCoord.xy / (uDot * 1.15);
  vec2 i = floor(p);
  float r = 0.6 * a;
  return a < 0.04 ? 0.0 : smoothstep(r, r - 0.22, length(fract(p) - 0.5 - (hash(i) - 0.5) * 0.4));
}

/** Tall chimneys with ledges. x: covered, y: how close to the lit edge, z: glowing cracks. */
vec3 chimneys(vec2 p, float seed) {
  float id = floor(p.x), h = hash(vec2(id, seed));
  float x = fract(p.x) - 0.5 + (h - 0.5) * 0.4 + (noise(vec2(p.y * 0.9, id + seed)) - 0.5) * 0.35;
  float ledge = floor(p.y * 2.3 + h * 5.0);
  float wide = 0.13 + h * 0.13 + 0.07 * hash(vec2(ledge, id + seed)) + 0.025 * noise(vec2(p.y * 14.0, id));
  float d = wide - abs(x);
  float crack = smoothstep(0.014, 0.0, abs(x + (noise(vec2(p.y * 7.0, id + 9.0)) - 0.5) * 0.3)) * smoothstep(0.6, 0.85, noise(vec2(p.y * 2.6, id + seed))) * (0.6 + 0.4 * sin(uTime + id));
  return h < 0.3 ? vec3(0.0) : vec3(smoothstep(0.0, 0.006, d), smoothstep(0.09, 0.0, wide + x), crack * step(0.03, d));
}
/** Hanging threads strung with lamps. */
vec3 threads(vec2 p, float seed) {
  float id = floor(p.x), h = hash(vec2(id, seed));
  float x = fract(p.x) - 0.5 + (h - 0.5) * 0.5 + sin(p.y * 1.1 + h * 20.0 + uTime * 0.25) * 0.12;
  float bead = p.y * (2.6 + h * 2.0) + h * 7.0;
  float size = 0.045 + 0.09 * hash(vec2(floor(bead), id + seed));
  float d = length(vec2(x, (fract(bead) - 0.5) / (2.6 + h * 2.0)));
  float lamp = smoothstep(size, size - 0.02, d);
  float pulse = 0.5 + 0.5 * sin(uTime * 1.3 - bead * 0.9 + h * 9.0);
  return h < 0.25 ? vec3(0.0) : vec3(max(smoothstep(0.018, 0.01, abs(x)), lamp), 0.4, lamp * pulse * smoothstep(size, 0.0, d) * 1.4);
}
/** Broad folded ribbons of a red tide. */
vec3 ribbons(vec2 p, float seed) {
  float y = p.y + sin(p.x * 0.55 + seed * 3.0 + uTime * 0.07) * 0.6 + (noise(vec2(p.x * 0.8 - uTime * 0.06, seed)) - 0.5) * 0.9;
  float id = floor(y), h = hash(vec2(id, seed));
  float f = fract(y), wide = 0.12 + 0.3 * h * (0.55 + 0.45 * sin(p.x * 0.9 + h * 30.0));
  float d = wide - abs(f - 0.5);
  float comb = step(0.55, fract(p.x * 5.0 + f * 1.6)) * smoothstep(0.1, 0.02, d);
  return vec3(smoothstep(0.0, 0.008, d) * (1.0 - comb), smoothstep(0.16, 0.0, 0.5 + wide - f), smoothstep(0.012, 0.0, abs(d - 0.05)) * 0.5);
}
/** Chains of boxy algae cells, each with a spiral band inside. */
vec3 chains(vec2 p, float seed) {
  p = mat2(0.96, 0.28, -0.28, 0.96) * p;
  float id = floor(p.x), h = hash(vec2(id, seed));
  float x = fract(p.x) - 0.5 + (h - 0.5) * 0.4 + sin(p.y * 0.7 + h * 12.0 + uTime * 0.12) * 0.14;
  float wide = 0.08 + h * 0.12, link = p.y * (1.5 + h);
  float f = fract(link) - 0.5;
  float d = wide * (1.0 - pow(abs(f) * 2.0, 6.0) * 0.55) - abs(x);
  float coil = smoothstep(0.03, 0.01, abs(x - sin(link * 9.0) * wide * 0.62)) * step(0.02, d);
  return h < 0.3 ? vec3(0.0) : vec3(smoothstep(0.0, 0.008, d) * (0.62 + 0.38 * step(d, 0.022)), coil, coil * 0.35);
}
/** The net of light under a rippling surface. */
float net(vec2 p) {
  float a = 9.0, b = 9.0;
  vec2 i = floor(p), f = fract(p);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 40.0));
    float d = length(g + 0.5 + 0.42 * sin(uTime * 0.7 + 6.28 * o) - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return smoothstep(0.16, 0.02, b - a);
}
vec3 scenery(vec2 p, float seed) {
  if (uKind == 0) return chimneys(p * vec2(1.5, 1.0), seed);
  if (uKind == 1) return threads(p * vec2(2.1, 1.0), seed);
  if (uKind == 2) return ribbons(p * vec2(1.1, 1.7), seed);
  if (uKind == 3) return chains(p * vec2(1.7, 1.0), seed);
  return vec3(net(p * vec2(1.3, 2.6)) * 0.55, 1.0, 0.25);
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float wave = (noise(vec2(p.x * 1.7 + uMove.x * 0.02, uTime * 0.05)) - 0.5) * 0.16;
  float y = vUv.y + uMove.y * 0.004 + wave;
  vec3 color = mix(uLow, uMid, smoothstep(-0.1, 0.6, y));
  color = mix(color, uHigh, smoothstep(0.42, 1.15, y));
  // The light falls off in torn bands rather than one smooth sweep.
  float band = floor(y * 7.0 + noise(vec2(p.x * 3.0 + uMove.x * 0.03, 3.0)) * 0.9);
  color *= 0.94 + 0.12 * fract(band * 0.5 + 0.25);
  color = mix(color, uLow, dots(clamp(0.62 - y, 0.0, 0.6)) * 0.4);

  // Slanted shafts of light, hard-edged, swinging slowly. They swell when you grow or feast.
  float slant = p.x * 1.6 + (vUv.y - 1.0) * (0.75 + 0.12 * sin(uTime * 0.13)) + uMove.x * 0.018;
  float shaft = step(0.6, noise(vec2(slant * 3.2, uTime * 0.05))) * 0.6 + step(0.66, noise(vec2(slant * 5.5 + 7.0, uTime * 0.08))) * 0.4;
  color = mix(color, mix(uHigh, uAccent, 0.35), shaft * smoothstep(0.1, 1.1, vUv.y) * (uKind == 4 ? 0.1 : 0.2 + 0.25 * uPulse));

  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 q = p * (4.6 - k * 1.15) + uMove * (0.05 + k * 0.05) + vec2(k * 3.7, k * 1.9 - uRush * (1.0 + k));
    vec3 s = scenery(q, k * 11.0 + 1.0);
    vec3 paint = mix(color, uLow, uKind == 4 ? 0.0 : 0.26 + k * 0.17);
    if (uKind == 4) paint = mix(color, uAccent, 0.5);
    paint = mix(paint, mix(paint, uHigh, 0.45), s.y * (0.32 - k * 0.05));
    paint = mix(paint, uLow, dots(clamp(0.55 - s.y, 0.0, 0.5)) * 0.35 * float(uKind != 4));
    color = mix(color, paint, s.x * uShow * (uKind == 4 ? smoothstep(-0.1, 1.0, vUv.y) * (0.75 - k * 0.2) : 1.0));
    color += uAccent * s.z * uShow * (0.5 + k * 0.16) * (uKind == 2 || uKind == 3 ? 0.35 : 1.0);
  }
  // A little tooth, as if printed on paper.
  color *= 0.965 + 0.07 * hash(floor(gl_FragCoord.xy / max(1.0, uDot * 0.3)));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

/** Used by the water and by the weeds in front, so they always agree. */
const shared = {
  uTime: water.uTime,
  uDot: water.uDot,
  uLow: { value: new Color() },
  uMid: { value: new Color() },
  uHigh: { value: new Color() },
  uAccent: { value: new Color() },
  uMove: { value: new Vector2() },
  uAspect: { value: 1.6 },
  uKind: { value: 0 },
  uShow: { value: 1 },
  uRush: { value: 0 },
  uPulse: { value: 0 },
}

/** The same scenery once more, dark and close to the lens, only along the edges of the screen. */
const nearShader = fragmentShader.slice(0, fragmentShader.indexOf('void main() {')) + /* glsl */ `
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec2 q = p * 1.15 + uMove * 0.2 + vec2(5.3, -uRush * 5.0);
  float edge = smoothstep(0.27, 0.5, abs(p.y) + 0.5 * smoothstep(0.3, 0.62, abs(p.x) / uAspect) - 0.12);
  float weed = 0.0;
  if (uKind < 4) {
    vec3 s = scenery(q + (noise(q * 2.0 + uTime * 0.1) - 0.5) * 0.12, 50.0);
    weed = s.x;
  }
  float a = weed * step(0.5, edge + (noise(q * 5.0) - 0.5) * 0.35) * uShow;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(uLow, vec3(0.03, 0.015, 0.03), 0.35), a * 0.94);
  #include <colorspace_fragment>
}`

/** Dark weeds that pass in front of everything, for depth. */
export function Foreground() {
  const material = useMemo(() => new ShaderMaterial({ vertexShader, fragmentShader: nearShader, transparent: true, depthWrite: false, depthTest: false, uniforms: shared }), [])
  return (
    <mesh material={material} frustumCulled={false} renderOrder={50}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

/** Water behind everything. Its colors drift toward the layer the player is in. */
export function Backdrop() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(() => {
    const layer = LAYERS[getGame().layer]
    shared.uLow.value.set(layer.low)
    shared.uMid.value.set(layer.mid)
    shared.uHigh.value.set(layer.high)
    shared.uAccent.value.set(layer.accent)
    shared.uKind.value = getGame().layer
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: shared,
    })
  }, [])
  const goal = useMemo(() => new Color(), [])

  useFrame(({ camera, viewport, gl }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1)
    const index = stage.layer ?? getGame().layer
    const layer = LAYERS[index]
    const ease = 1 - Math.exp(-1.6 * delta)
    const u = shared
    water.uTime.value += delta
    water.uDot.value = Math.max(3, (gl.domElement.height / 720) * 4.6)
    u.uLow.value.lerp(goal.set(layer.low), ease)
    u.uMid.value.lerp(goal.set(layer.mid), ease)
    u.uHigh.value.lerp(goal.set(layer.high), ease)
    u.uAccent.value.lerp(goal.set(layer.accent), ease)
    // Old scenery fades out before the next layer's fades in.
    const same = u.uKind.value === index
    u.uShow.value = MathUtils.clamp(u.uShow.value + (same ? delta * 1.2 : -delta * 2), 0, 1)
    if (!same && u.uShow.value === 0) u.uKind.value = index
    u.uRush.value += delta * (Math.sin(getSim().rising * Math.PI) * -3.2 + stage.rush)
    u.uMove.value.set(camera.position.x, camera.position.y)
    u.uAspect.value = viewport.aspect
    const sim = getSim()
    const cheer = getGame().mode === 'play' && (sim.feasting || sim.spurting) ? 1 : 0
    u.uPulse.value += (cheer - u.uPulse.value) * (1 - Math.exp(-4 * delta))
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
