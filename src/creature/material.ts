import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three'
import type { Design, Paint } from './design'
import { centerAt, radiusAt, xAt } from './surface'

/** Light shared by every creature. The backdrop moves these between layers. */
export const water = {
  uTime: { value: 0 },
  uSky: { value: new Color('#ffd9a0') },
  uDeep: { value: new Color('#5a2a5e') },
  uFog: { value: new Color('#6b2f58') },
}

const vertexShader = /* glsl */ `
attribute float aSlot;
attribute vec3 aSway;
attribute float aPhase;
uniform float uTime, uSwim;
varying vec3 vRest, vObj, vRay, vNormal, vWorld;
varying float vSlot;
void main() {
  float beat = uTime * (2.2 + uSwim * 7.0);
  vec3 p = position + aSway * sin(beat - aPhase);
  float tail = smoothstep(0.7, -1.6, p.x);
  p.y += sin(beat * 0.8 + p.x * 2.1) * (0.03 + 0.05 * uSwim) * (0.3 + tail);
  p.yz *= 1.0 + 0.018 * sin(uTime * 1.9);
  vRest = position;
  vObj = p;
  vSlot = aSlot;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vRay = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - p;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragmentShader = /* glsl */ `
uniform vec3 uBase, uSecond, uGlow, uSky, uDeep, uFog, uCore[3];
uniform float uTime, uHurt, uScale, uHaze;
uniform int uPattern;
varying vec3 vRest, vObj, vRay, vNormal, vWorld;
varying float vSlot;

vec3 hash(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
vec2 cells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    float d = length(g + 0.2 + hash(i + g) * 0.6 - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return vec2(a, b);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  #define H(o) hash(i + o).x
  return mix(mix(mix(H(vec3(0,0,0)), H(vec3(1,0,0)), f.x), mix(H(vec3(0,1,0)), H(vec3(1,1,0)), f.x), f.y),
             mix(mix(H(vec3(0,0,1)), H(vec3(1,0,1)), f.x), mix(H(vec3(0,1,1)), H(vec3(1,1,1)), f.x), f.y), f.z);
}
float pattern(vec3 p) {
  float k = mix(6.5, 1.8, uScale);
  float wobble = noise(p * 2.0) * 1.2;
  if (uPattern == 1) return 1.0 - smoothstep(0.3, 0.36, cells(p * k * 0.7).x);
  if (uPattern == 2) return smoothstep(0.1, 0.25, sin(p.x * k * 2.2 + wobble));
  if (uPattern == 3) return smoothstep(0.1, 0.3, sin(p.y * k * 3.0 + p.x * 0.6 + wobble));
  if (uPattern == 4) { vec2 c = cells(p * k * 0.6); return 1.0 - smoothstep(0.05, 0.12, c.y - c.x); }
  if (uPattern == 5) return smoothstep(0.48, 0.56, noise(p * k * 0.75));
  if (uPattern == 6) return smoothstep(0.55, -0.5, p.y + (uScale - 0.5));
  if (uPattern == 7) return smoothstep(0.0, 0.25, sin(cells(p * k * 0.34).x * 21.0));
  return 0.0;
}

void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 view = normalize(cameraPosition - vWorld);
  float facing = max(0.0, dot(n, view));
  float rim = pow(1.0 - facing, 2.6);
  float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.25, 1.0, 0.55)));
  float shine = pow(max(0.0, dot(reflect(-view, n), normalize(vec3(-0.35, 0.85, 0.6)))), 38.0);

  vec3 color;
  float emit = 0.0;
  int slot = int(vSlot + 0.5);
  if (slot == 6) {
    float mark = pattern(vRest);
    color = mix(uBase, uSecond, mark);
    vec3 ray = normalize(vRay);
    float inside = 0.0;
    for (int i = 0; i < 3; i++) {
      float d = length(cross(ray, uCore[i] - vObj));
      float r = i == 0 ? 0.24 : 0.13;
      inside += smoothstep(r, r * 0.6, d) * (i == 0 ? 0.5 : 0.32);
    }
    color = mix(color, uGlow, inside * facing * (1.0 - mark * 0.6));
    color = mix(color, color * color * 0.9, rim * 0.5);
    emit = 0.16 * pow(facing, 1.5);
  } else if (slot == 0) color = uBase;
  else if (slot == 1) color = uSecond;
  else if (slot == 2) { color = uGlow; emit = 0.5 + 0.12 * sin(uTime * 2.4 + vRest.x * 4.0); }
  else if (slot == 3) color = vec3(0.96, 0.92, 0.84);
  else if (slot == 4) color = vec3(0.035, 0.015, 0.05);
  else color = vec3(0.82, 0.16, 0.24);

  vec3 lit = color * mix(uDeep * 0.75 + 0.2, uSky * 0.55 + 0.72, light);
  lit = mix(lit, color, emit);
  lit += (uSky * 0.5 + uGlow * 0.3) * rim * 0.62;
  lit += vec3(1.0, 0.97, 0.9) * shine * (slot == 4 || slot == 3 || slot == 6 ? 0.75 : 0.3);
  lit = mix(lit, vec3(1.0, 0.25, 0.2), uHurt * 0.7);
  lit = mix(lit, uFog, clamp(uHaze + clamp(-vWorld.z - 1.0, 0.0, 30.0) * 0.038, 0.0, 0.93));
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
}`

export function creatureMaterial(design: Design) {
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    uniforms: {
      ...water,
      uBase: { value: new Color() },
      uSecond: { value: new Color() },
      uGlow: { value: new Color() },
      uCore: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uPattern: { value: 0 },
      uScale: { value: 0.5 },
      uSwim: { value: 0.2 },
      uHurt: { value: 0 },
      uHaze: { value: 0 },
    },
  })
  dress(material, design)
  return material
}

/** Applies paint and body shape to a material without rebuilding it. */
export function dress(material: ShaderMaterial, { paint, body }: { paint: Paint; body: Design['body'] }) {
  const u = material.uniforms
  u.uBase.value.set(paint.base)
  u.uSecond.value.set(paint.second)
  u.uGlow.value.set(paint.glow)
  u.uPattern.value = paint.pattern
  u.uScale.value = paint.scale
  const spots = [[0.45, 0, 0], [0.27, 0.3, 0.2], [0.6, -0.4, -0.1]]
  spots.forEach(([t, y, z], i) => {
    const r = radiusAt(body, t)
    u.uCore.value[i].set(xAt(body, t), centerAt(body, t) + y * r, z * r)
  })
}
