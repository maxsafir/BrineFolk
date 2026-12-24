import { Color, Matrix4, Mesh, OrthographicCamera, Scene, WebGLRenderer, type BufferGeometry } from 'three'
import { creatureGeometry } from '../creature/build'
import { GENES } from '../creature/catalog'
import { SKINS, starterDesign, type Design, type GeneType, type Paint, type PartType } from '../creature/design'
import { creatureMaterial, dress, inkOf, water } from '../creature/material'
import { Mesher, SLOT } from '../creature/mesher'
import { markShape, partShape } from '../creature/parts'

/** Small pictures of parts, genes, skins and species, drawn once from the real 3D shapes. */
let renderer: WebGLRenderer | null = null
const scene = new Scene()
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
const starter = starterDesign()
const model: Design = { ...starter, parts: [], paint: { ...starter.paint, trim: '#ffb347', pattern: 0 } }
const material = creatureMaterial(model)
const mesh = new Mesh<BufferGeometry>(undefined, material)
const line = new Mesh<BufferGeometry>(undefined, inkOf(material, 0.022))
mesh.add(line)
scene.add(mesh)
camera.position.z = 8

function snap(geometry: BufferGeometry, pad: number, pixels = 144) {
  if (!renderer) {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setClearColor(new Color(0), 0)
  }
  if (renderer.domElement.width !== pixels) renderer.setSize(pixels, pixels, false)
  mesh.geometry = line.geometry = geometry
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  geometry.boundingBox!.getCenter(mesh.position).negate().applyEuler(mesh.rotation)
  const r = geometry.boundingSphere!.radius * pad
  camera.left = camera.bottom = -r
  camera.right = camera.top = r
  camera.updateProjectionMatrix()
  // Pictures are small, so their pen dots are too.
  const dot = water.uDot.value
  water.uDot.value = pixels > 200 ? dot : 5
  renderer.render(scene, camera)
  water.uDot.value = dot
  return renderer.domElement.toDataURL()
}

const pictures = new Map<string, string>()

function once(key: string, draw: () => string) {
  let url = pictures.get(key)
  if (!url) {
    url = draw()
    pictures.set(key, url)
  }
  return url
}

function snapOnce(geometry: BufferGeometry, pad: number) {
  const url = snap(geometry, pad)
  geometry.dispose()
  return url
}

export const partThumb = (type: PartType, form = 0) =>
  once(`${type}${form}`, () => {
    dress(material, model)
    mesh.rotation.set(0.42, -0.4, type === 'eye' ? -0.35 : -0.18)
    return snapOnce(partShape(type, form).build(), 1.02)
  })

export const geneThumb = (gene: GeneType) =>
  once(gene, () => {
    dress(material, model)
    mesh.rotation.set(0.85, 0.3, 0)
    const color = new Color(GENES[gene].color).toArray()
    return snapOnce(new Mesher().add(markShape(gene), new Matrix4(), color, SLOT.spark).build(), 1)
  })

export const skinThumb = (skin: (typeof SKINS)[number]) =>
  once(skin, () => {
    const design: Design = { ...model, body: { ...model.body, length: 1.5, skin: SKINS.indexOf(skin) } }
    dress(material, design)
    mesh.rotation.set(0.3, -0.5, 0.2)
    return snapOnce(creatureGeometry(design), 0.95)
  })

export const speciesThumb = (index: number, design: Design) =>
  once(`species${index}`, () => {
    dress(material, design)
    mesh.rotation.set(0.15, -0.35, 0)
    // Not freed, because the same body may be swimming in the world.
    return snap(creatureGeometry(design), 0.95)
  })

/** A large drawing for the field book. */
export const speciesPlate = (index: number, design: Design) =>
  once(`plate${index}`, () => {
    dress(material, design)
    mesh.rotation.set(0.12, -0.3, 0)
    return snap(creatureGeometry(design), 0.9, 640)
  })

const bodies = new WeakMap<Design, string>()

/** A portrait of one of the player's own bodies. */
export function designThumb(design: Design) {
  let url = bodies.get(design)
  if (!url) {
    dress(material, design)
    mesh.rotation.set(0.15, -0.35, 0)
    url = snap(creatureGeometry(design), 0.95)
    bodies.set(design, url)
  }
  return url
}

const STONE = { base: '#d8c4a0', second: '#a98f6b', belly: '#e9dcc0', trim: '#b89d78', glow: '#f3e8cf' }
export const fossilThumb = (design: Design) => {
  const pressed: Design = { ...design, body: { ...design.body, skin: 1 }, paint: { ...design.paint, ...STONE }, parts: design.parts.map((p) => ({ ...p, tint: undefined, genes: [null, null] })), insides: [null, null, null] }
  dress(material, pressed)
  mesh.rotation.set(0.05, -0.1, 0.08)
  return snapOnce(creatureGeometry(pressed), 0.95)
}

export function patternThumb(paint: Paint) {
  dress(material, { ...model, paint })
  mesh.rotation.set(0.1, -0.3, 0)
  return snap(creatureGeometry(model), 0.72)
}
