import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three'
import { INSIDES } from './catalog'
import { ORGANELLES, type Design } from './design'
import { centerAt, radiusAt, xAt } from './surface'

/** Light shared by every creature. The backdrop moves these between layers. */
export const water = {
  uTime: { value: 0 },
  uSky: { value: new Color('#ffd9a0') },
  uDeep: { value: new Color('#5a2a5e') },
  uFog: { value: new Color('#6b2f58') },
  /** Size of a pen dot in screen pixels. */
  uDot: { value: 5 },
}

const vertexShader = /* glsl */ `
attribute float aSlot;
attribute vec3 aSway, aTint;
attribute float aPhase;
uniform float uTime, uSwim, uBeat;
varying vec3 vRest, vObj, vRay, vNormal, vWorld, vTint, vRestNormal;
varying float vSlot;
uniform float uInk, uLength, uGulp;
void main() {
  float beat = uBeat;
  vec3 p = position + aSway * sin(beat - aPhase);
  float tail = smoothstep(0.7, -1.6, p.x);
  p.y += sin(beat * 0.8 + p.x * 2.1) * (0.03 + 0.05 * uSwim) * (0.3 + tail);
  p.yz *= 1.0 + 0.018 * sin(uTime * 1.9);
  // A swallowed meal travels down the body as a lump.
  float lump = (p.x - mix(0.55, -0.6, uGulp) * uLength) / 0.24;
  if (uGulp > 0.0 && uGulp < 1.0) p.yz *= 1.0 + 0.3 * exp(-lump * lump) * sin(uGulp * 3.14);
  vRest = position;
  vRestNormal = normal;
  vObj = p;
  vSlot = aSlot;
  vTint = aTint;
  vec4 world = modelMatrix * vec4(p, 1.0);
  // The line sits just behind the paint, so it only shows around the edge.
  if (uInk > 0.0) world.xyz += normalize(world.xyz - cameraPosition) * 0.09 * length(modelMatrix[0].xyz);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vRay = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - p;
  gl_Position = projectionMatrix * viewMatrix * world;
  if (uInk > 0.0) {
    // The line swells and thins like one drawn with a brush.
    vec2 out2 = (projectionMatrix * viewMatrix * vec4(vNormal, 0.0)).xy;
    float press = 0.55 + 0.75 * (0.5 + 0.5 * sin(position.x * 5.0 + position.y * 3.0 + position.z * 4.0));
    gl_Position.xy += normalize(out2 + 0.0001) * uInk * press * gl_Position.w * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0);
  }
}`

const fragmentShader = /* glsl */ `
uniform vec3 uBase, uSecond, uBelly, uTrim, uGlow, uSky, uDeep, uFog, uCore[4], uInsideColor[4];
uniform vec3 uLook;
uniform float uMood, uTime, uHurt, uScale, uHaze, uStrength, uClear, uVenom, uShock, uBlink;
uniform float uDot, uInk, uShut, uTell;
uniform int uPattern, uSkin, uInside[4];
varying vec3 vRest, vObj, vRay, vNormal, vWorld, vTint, vRestNormal;
varying float vSlot;

vec3 hash(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
// The cell the last call landed in, so whole panes can share a tilt.
vec3 pane;
vec2 cells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    float d = length(g + 0.2 + hash(i + g) * 0.6 - f);
    if (d < a) { b = a; a = d; pane = i + g; } else if (d < b) b = d;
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
  if (uPattern == 6) return smoothstep(-0.55, 0.5, p.x + (uScale - 0.5) * 1.6);
  if (uPattern == 7) return smoothstep(0.0, 0.25, sin(cells(p * k * 0.34).x * 21.0));
  if (uPattern == 8) return smoothstep(0.2, 0.35, sin(p.x * k * 2.4 + abs(fract(p.y * k * 0.5) - 0.5) * 7.0));
  if (uPattern == 9) return 1.0 - smoothstep(0.1, 0.2, abs(noise(p * k * 0.6) - 0.5) * 4.0);
  if (uPattern == 10) return 1.0 - smoothstep(0.06, 0.1, abs(cells(p * k * 0.6).x - 0.3));
  if (uPattern == 11) return smoothstep(0.35, 0.45, noise(vec3(p.x * k * 0.35, p.y * k * 2.2, p.z * k * 2.2)));
  return 0.0;
}

/** Pen dots that grow where the shadow is deeper, like an old plankton drawing. */
float stipple(float dark) {
  vec2 p = mat2(0.8, -0.6, 0.6, 0.8) * gl_FragCoord.xy / uDot;
  vec2 i = floor(p), f = fract(p) - 0.5;
  vec2 shift = (hash(vec3(i, 1.0)).xy - 0.5) * 0.5;
  float r = 0.62 * dark;
  return dark < 0.04 ? 0.0 : smoothstep(r, r - 0.22, length(f - shift));
}

/** How much of one inner body the line of sight passes through. Each kind has its own shape. */
float inner(vec3 ray, vec3 at, int kind, float seed) {
  vec3 to = at + 0.03 * vec3(sin(uTime * 0.9 + seed), cos(uTime * 1.1 + seed), 0.0) - vObj;
  vec3 near = dot(to, ray) * ray - to;
  float d = length(near);
  if (kind == 1) { // Powerhouse: a bean with folds across it.
    float b = length(near * vec3(0.62, 1.35, 1.0));
    return smoothstep(0.19, 0.16, b) * (0.72 + 0.4 * step(0.0, sin(near.x * 52.0 + near.y * 12.0)));
  }
  if (kind == 2) return smoothstep(0.3, 0.28, d) * (0.38 + 0.8 * smoothstep(0.2, 0.29, d)); // Bubble
  if (kind == 3) return smoothstep(0.21, 0.19, d) * 0.4 + smoothstep(0.1, 0.085, abs(near.x + near.y) * 0.7 + abs(near.x - near.y) * 0.7); // Stone in a sac
  if (kind == 4) return smoothstep(0.21, 0.18, d) * (0.6 + 0.5 * smoothstep(0.09, 0.07, d)); // Second core
  if (kind == 5) { // Green body: stacked discs.
    float b = length(near * vec3(0.7, 1.25, 1.0));
    return smoothstep(0.21, 0.18, b) * (0.65 + 0.45 * step(0.2, sin(near.y * 62.0)));
  }
  return smoothstep(0.25, 0.16, d) * 0.7 + smoothstep(0.11, 0.08, d) * 0.3;
}

void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 view = normalize(cameraPosition - vWorld);
  int slot = int(vSlot + 0.5);
  float gloss = 38.0, shiny = 0.3;
  vec3 color;
  float emit = 0.0, extraRim = 0.0;

  if (slot == 6) {
    if (uSkin == 1) { // Hide: pebbled bumps.
      vec3 q = vRest * 8.0;
      n = normalize(n + (vec3(noise(q), noise(q + 17.0), noise(q + 31.0)) - 0.5) * 0.75);
    }
    if (uSkin == 4) { // Chalk: overlapping round plates.
      vec2 c = cells(vRest * 3.4);
      vec3 to = hash(pane + 9.0) - 0.5;
      n = normalize(n + to * 0.4 * smoothstep(0.55, 0.2, c.x));
    }
    if (uSkin == 5) { // Velvet: a soft nap.
      vec3 q = vRest * vec3(16.0, 26.0, 26.0);
      n = normalize(n + (vec3(noise(q), noise(q + 17.0), noise(q + 31.0)) - 0.5) * 0.9);
    }
    if (uSkin == 3) { // Glass: flat facets.
      cells(vRest * 4.6);
      vec3 f = hash(pane + 3.0);
      n = normalize(n + (f - 0.5) * 0.55);
    }
  }
  float facing = max(0.0, dot(n, view));
  float rim = pow(1.0 - facing, 2.6);
  float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.25, 1.0, 0.55)));

  if (slot == 6) {
    float mark = pattern(vRest) * uStrength;
    float under = smoothstep(0.1, -0.75, vRestNormal.y + 0.18 * noise(vRest * 4.0));
    color = mix(mix(uBase, uBelly, under), uSecond, mark);
    vec3 ray = normalize(vRay);
    float sheer = uClear * (uSkin == 1 || uSkin == 4 ? 0.5 : uSkin == 5 ? 0.7 : uSkin == 3 ? 1.15 : 1.0);
    for (int i = 0; i < 4; i++) {
      if (uInside[i] < 0) continue;
      float seen = inner(ray, uCore[i], uInside[i], float(i) * 2.0);
      color = mix(color, uInsideColor[i], clamp(seen * (0.3 + sheer) * pow(facing, 0.7) * (1.0 - mark * 0.35), 0.0, 0.95));
    }
    color = mix(color, color * color * 0.9, rim * 0.5);
    emit = (0.08 + 0.2 * uClear) * pow(facing, 1.5);
    shiny = 0.75;
    if (uSkin == 1) { shiny = 0.0; gloss = 12.0; color *= 0.86 + 0.2 * smoothstep(0.05, 0.35, cells(vRest * 9.0).x); }
    if (uSkin == 2) { // Slime: a wet film with shifting color.
      gloss = 90.0; shiny = 1.0;
      vec3 film = 0.5 + 0.5 * cos(6.283 * (facing * 1.3 + noise(vRest * 1.6 + uTime * 0.15) + vec3(0.0, 0.33, 0.67)));
      color = mix(color, film, 0.16 + 0.3 * rim);
    }
    if (uSkin == 4) {
      float d = cells(vRest * 3.4).x;
      float rib = 0.5 + 0.5 * sin(d * 60.0);
      float plate = smoothstep(0.52, 0.46, d);
      color = mix(color * 0.62, mix(color, vec3(0.98, 0.95, 0.88), 0.55 + 0.16 * rib), plate);
      color = mix(color, color * 0.6, smoothstep(0.16, 0.12, d) * 0.6);
      gloss = 16.0; shiny = 0.2; emit *= 0.4;
    }
    if (uSkin == 5) {
      float nap = noise(vRest * vec3(16.0, 26.0, 26.0));
      color *= 0.82 + 0.36 * nap;
      gloss = 6.0; shiny = 0.1; extraRim = 0.75;
    }
    if (uSkin == 3) {
      vec2 c = cells(vRest * 4.6);
      float seam = 1.0 - smoothstep(0.02, 0.07, c.y - c.x);
      color = mix(color, uGlow, seam * 0.5);
      gloss = 120.0; shiny = 1.3; extraRim = 0.35;
    }
  } else if (slot == 0) color = uBase;
  else if (slot == 1) color = uTrim;
  else if (slot == 2) { color = uGlow; emit = 0.5 + 0.12 * sin(uTime * 2.4 + vRest.x * 4.0); }
  else if (slot == 3) { color = vec3(0.96, 0.92, 0.84); shiny = 0.75; }
  else if (slot == 4) { color = vec3(0.035, 0.015, 0.05); shiny = 0.75; }
  else if (slot == 7) color = vTint;
  else if (slot == 8) { color = vTint; emit = 0.42 + 0.22 * sin(uTime * 3.4 + vRest.x * 5.0); shiny = 0.8; }
  else if (slot >= 9) { // Eyes that look around, with lids that show the mood.
    vec3 d = normalize(vRest - vTint);
    vec3 out3 = normalize(vec3(0.5, 0.35 * sign(vTint.y + 0.001), 0.001) + vec3(0.0, vTint.y, vTint.z * 1.6));
    vec3 gaze = normalize(out3 * 0.75 + uLook * 0.85 + vec3(0.0, 0.0, sign(vTint.z) * 0.12));
    float to = dot(d, gaze);
    float clock = fract(uTime * 0.21 + uBlink);
    float blink = max(smoothstep(0.03, 0.0, abs(clock - 0.97)), smoothstep(0.02, 0.0, abs(clock - 0.06)));
    // Angry lids slant toward the nose. Frightened eyes open wide, tired ones droop.
    float lid = 0.62 + (uMood > 0.0 ? -0.42 * uMood - d.x * 0.55 * uMood : -uMood * 0.3);
    lid = mix(lid, -1.1, blink);
    float low = mix(-0.8, 0.1, blink);
    float wide = uMood < 0.0 ? -uMood : 0.0;
    if (d.y > lid || d.y < low) { color = uTrim * 0.92; shiny = 0.1; }
    else if (to > 0.93 + wide * 0.035) { color = vec3(0.05, 0.02, 0.06); shiny = 0.0; }
    else if (to > 0.77) { color = mix(uGlow, uTrim, 0.35 + 0.35 * step(0.86, to)); emit = 0.35; }
    else { color = vec3(0.97, 0.94, 0.87); emit = 0.25; }
    if (length(d - normalize(gaze + vec3(-0.3, 0.42, 0.25))) < 0.2 && d.y < lid && blink < 0.4) { color = vec3(1.0); emit = 1.0; }
    gloss = 60.0;
  }
  else color = vec3(0.82, 0.16, 0.24);

  // Paint, not plastic: two flat tones, a hard-edged highlight and pen dots in the shade.
  float shine = pow(max(0.0, dot(reflect(-view, n), normalize(vec3(-0.35, 0.85, 0.6)))), gloss * 0.5);
  float tone = smoothstep(0.34, 0.46, light + 0.05 * noise(vRest * 7.0));
  vec3 shade = color * (uDeep * 0.55 + 0.44);
  vec3 lit = mix(shade, color * (uSky * 0.22 + 0.86), tone);
  lit = mix(lit, color * 1.08 + uSky * 0.06, smoothstep(0.8, 0.9, light) * 0.6);
  lit = mix(lit, color, emit);
  float dots = stipple(clamp((0.66 - light) * 1.35, 0.0, 0.82)) * (1.0 - emit) * (slot >= 9 || slot == 4 ? 0.0 : 1.0);
  lit = mix(lit, color * color * (uDeep * 0.5 + 0.12), dots * 0.62);
  lit += (uSky * 0.35 + uGlow * 0.15) * smoothstep(0.42, 0.6, rim) * light * (0.55 + extraRim);
  lit = mix(lit, mix(color, vec3(1.0, 0.98, 0.92), 0.82), smoothstep(0.42, 0.52, shine) * min(1.0, shiny * 1.1));
  lit = mix(lit, vec3(1.0, 0.25, 0.2), uHurt * 0.7);
  lit = mix(lit, vec3(0.45, 0.9, 0.12), uVenom * (0.35 + 0.2 * sin(uTime * 9.0)));
  lit = mix(lit, vec3(0.86, 0.72, 1.0), uShock * (0.4 + 0.3 * step(0.0, sin(uTime * 14.0))));
  lit = mix(lit, uFog, clamp(uHaze + clamp(-vWorld.z - 1.0, 0.0, 30.0) * 0.038, 0.0, 0.93));
  lit = mix(lit, mix(uDeep, vec3(0.75, 0.86, 0.95), 0.35 + 0.65 * tone), uShut * 0.72);
  lit = mix(lit, vec3(1.0, 0.72, 0.3), uTell * 0.3);
  if (uInk > 0.0) lit = mix(mix(uTrim, uBase, 0.5) * mix(uDeep, vec3(0.2), 0.5) * 0.42, uFog, clamp(uHaze * 1.02 + clamp(-vWorld.z - 1.0, 0.0, 30.0) * 0.038, 0.0, 0.95));
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
}`

/** Where the core and the three extra bodies float, tail to nose. */
const PLACES = [[0.5, 0, 0], [0.24, 0.12, 0.1], [0.4, -0.42, 0.2], [0.7, -0.1, 0.1]]

export function insidePlace(body: Design['body'], i: number, out = new Vector3()) {
  const [t, y, z] = PLACES[i]
  const r = radiusAt(body, t)
  return out.set(xAt(body, t), centerAt(body, t) + y * r, z * r)
}

export function creatureMaterial(design: Design) {
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    uniforms: {
      ...water,
      uBase: { value: new Color() },
      uSecond: { value: new Color() },
      uBelly: { value: new Color() },
      uTrim: { value: new Color() },
      uGlow: { value: new Color() },
      uCore: { value: PLACES.map(() => new Vector3()) },
      uInside: { value: [0, -1, -1, -1] },
      uInsideColor: { value: PLACES.map(() => new Color()) },
      uPattern: { value: 0 },
      uSkin: { value: 0 },
      uScale: { value: 0.5 },
      uStrength: { value: 1 },
      uClear: { value: 0.5 },
      uSwim: { value: 0.2 },
      /** Counts strokes. It is added up over time, so a change of pace never makes the body skip. */
      uBeat: { value: Math.random() * 40 },
      uHurt: { value: 0 },
      uVenom: { value: 0 },
      uShock: { value: 0 },
      uHaze: { value: 0 },
      uBlink: { value: Math.random() },
      uInk: { value: 0 },
      uGulp: { value: 0 },
      uLength: { value: 2 },
      uLook: { value: new Vector3(1, 0, 0.4) },
      uMood: { value: 0 },
      uShut: { value: 0 },
      uTell: { value: 0 },
    },
  })
  dress(material, design)
  return material
}

/** Moves the body's strokes on. */
export function paddle({ uniforms }: ShaderMaterial, delta: number) {
  uniforms.uBeat.value += delta * (2.2 + uniforms.uSwim.value * 7)
}

const LINE = 0.0042
const inks = new WeakMap<ShaderMaterial, ShaderMaterial>()

/** The pen line around a creature. It shares every setting with the paint it surrounds. */
export function inkOf(material: ShaderMaterial, width = LINE) {
  let ink = inks.get(material)
  if (!ink) {
    ink = new ShaderMaterial({ vertexShader, fragmentShader, side: DoubleSide, uniforms: { ...material.uniforms, uInk: { value: width } } })
    inks.set(material, ink)
    const line = ink
    material.addEventListener('dispose', () => line.dispose())
  }
  return ink
}

/** Applies paint, skin and insides to a material without rebuilding it. */
export function dress(material: ShaderMaterial, { paint, body, insides }: Pick<Design, 'paint' | 'body' | 'insides'>) {
  const u = material.uniforms
  u.uBase.value.set(paint.base)
  u.uSecond.value.set(paint.second)
  u.uBelly.value.set(paint.belly)
  u.uTrim.value.set(paint.trim)
  u.uGlow.value.set(paint.glow)
  u.uPattern.value = paint.pattern
  u.uScale.value = paint.scale
  u.uStrength.value = paint.strength
  u.uClear.value = paint.clear
  u.uSkin.value = body.skin
  u.uLength.value = body.length
  u.uInsideColor.value[0].set(paint.glow)
  PLACES.forEach((_, i) => {
    insidePlace(body, i, u.uCore.value[i])
    if (i === 0) return
    const kind = insides[i - 1]
    u.uInside.value[i] = kind ? ORGANELLES.indexOf(kind) + 1 : -1
    if (kind) u.uInsideColor.value[i].set(INSIDES[kind].color)
  })
}
