import { Color, OrthographicCamera, Scene, Mesh, WebGLRenderer, type BufferGeometry } from 'three'
import { creatureGeometry } from '../creature/build'
import { starterDesign, type Paint, type PartType } from '../creature/design'
import { creatureMaterial, dress } from '../creature/material'
import { partShape } from '../creature/parts'

/** Small pictures of parts and patterns, drawn once from the real 3D shapes. */
let renderer: WebGLRenderer | null = null
const scene = new Scene()
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
const model = { ...starterDesign(), parts: [] }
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
  geometry.boundingBox!.getCenter(mesh.position).negate().applyEuler(mesh.rotation)
  const r = geometry.boundingSphere!.radius * pad
  camera.left = camera.bottom = -r
  camera.right = camera.top = r
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  return renderer.domElement.toDataURL()
}

const parts = new Map<string, string>()

export function partThumb(type: PartType, form: number) {
  const key = `${type}${form}`
  let url = parts.get(key)
  if (!url) {
    dress(material, { ...model, paint: { base: '#ff8a5c', second: '#ffb347', glow: '#fff0b0', pattern: 0, scale: 0.5 } })
    mesh.rotation.set(0.42, -0.4, type === 'eye' ? -0.35 : -0.18)
    const geometry = partShape(type, form).build()
    url = snap(geometry, 1.02)
    geometry.dispose()
    parts.set(key, url)
  }
  return url
}

export function patternThumb(paint: Paint) {
  dress(material, { ...model, paint })
  mesh.rotation.set(0.1, -0.3, 0)
  return snap(creatureGeometry(model), 0.72)
}
