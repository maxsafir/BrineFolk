import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { Body, Design, Part } from './design'
import { Mesher, SLOT } from './mesher'
import { GENES } from './catalog'
import { markShape, partShape } from './parts'
import { normalAt, pointAt } from './surface'

/** Where a part sits. The mirror copy goes on the far side of the body. */
export function placePart(body: Body, item: Part, mirror = false) {
  const a = mirror ? -item.a : item.a
  const y = normalAt(body, item.t, a)
  const position = pointAt(body, item.t, a)
  const x = new Vector3(1, 0, 0)
  if (Math.abs(y.x) > 0.96) x.set(0, 1, 0)
  x.addScaledVector(y, -x.dot(y)).normalize()
  const z = new Vector3().crossVectors(x, y)
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
  turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), mirror ? -item.spin : item.spin))
  return { position, normal: y, matrix: new Matrix4().compose(position, turn, new Vector3(1, item.long ?? 1, 1).multiplyScalar(item.size)) }
}

/** Parts on the middle line are single. All others come in pairs. */
export const isPaired = (body: Body, item: Part) => Math.abs(pointAt(body, item.t, item.a).z) > 0.09

export function bodyMesh(body: Body, target = new Mesher()) {
  const place = (u: number) => 0.5 - 0.5 * Math.cos(u * Math.PI)
  return target.grid(40, 30, (u, w) => pointAt(body, place(u), w * Math.PI * 2), SLOT.body, {
    normal: (u, w) => normalAt(body, place(u), w * Math.PI * 2),
  })
}

const rgb = (hex: string) => new Color(hex).toArray()

/** Adds one part with its own color and the marks of its genes. */
export function addPart(mesh: Mesher, item: Part, matrix: Matrix4) {
  mesh.add(partShape(item.type, item.form), matrix, item.tint ? rgb(item.tint) : undefined)
  item.genes.forEach((gene, i) => {
    if (!gene) return
    // The second gene sits a little wider, so both can be seen.
    const ring = matrix.clone().multiply(new Matrix4().makeRotationY(i * 0.55).scale(new Vector3().setScalar(i ? 1.28 : 1)))
    mesh.add(markShape(gene), ring, rgb(GENES[gene].color), SLOT.spark)
  })
}

const cache = new WeakMap<Design, BufferGeometry>()

/** Designs are never changed in place, so each one is built once. */
export function creatureGeometry(design: Design) {
  let geometry = cache.get(design)
  if (!geometry) {
    const mesh = bodyMesh(design.body)
    for (const item of design.parts) {
      addPart(mesh, item, placePart(design.body, item).matrix)
      if (isPaired(design.body, item)) addPart(mesh, item, placePart(design.body, item, true).matrix)
    }
    geometry = mesh.build()
    cache.set(design, geometry)
  }
  return geometry
}
