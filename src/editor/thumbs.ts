import { Color, Matrix4, Mesh, OrthographicCamera, Scene, WebGLRenderer, type BufferGeometry } from 'three'
import { creatureGeometry } from '../creature/build'
import { GENES } from '../creature/catalog'
import { SKINS, starterDesign, type Design, type GeneType, type Paint, type PartType } from '../creature/design'
import { creatureMaterial, dress } from '../creature/material'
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
scene.add(mesh)
camera.position.z = 8

function snap(geometry: BufferGeometry, pad: number) {
  if (!renderer) {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(144, 144, false)
    renderer.setClearColor(new Color(0), 0)
  }
  mesh.geometry = geometry
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  geometry.boundingBox!.getCenter(mesh.position).negate().applyEuler(mesh.rotation)
  const r = geometry.boundingSphere!.radius * pad
  camera.left = camera.bottom = -r
  camera.right = camera.top = r
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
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

export function patternThumb(paint: Paint) {
  dress(material, { ...model, paint })
  mesh.rotation.set(0.1, -0.3, 0)
  return snap(creatureGeometry(model), 0.72)
}
