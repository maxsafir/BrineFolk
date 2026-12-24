import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Matrix4, Quaternion, Vector3, type Group } from 'three'
import { starterDesign, type PartType } from '../creature/design'
import { creatureMaterial, inkOf, paddle } from '../creature/material'
import { Mesher, SLOT, type V3 } from '../creature/mesher'
import { partShape } from '../creature/parts'
import { SPECIES } from '../sim/layers'

type Stroke = [number, number][]
/** Something growing on a letter: part, form, place, lean and size. */
type Growth = [type: PartType, form: number, x: number, y: number, lean: number, size: number]

/** The name of the game, written as nine creatures. Strokes are drawn on a grid 1.4 high. */
const LETTERS: { wide: number; strokes: Stroke[]; grows: Growth[]; species: number; skin: number }[] = [
  { wide: 0.95, species: 8, skin: 4, strokes: [[[0, 0], [0, 0.7], [0, 1.4]], [[0, 1.4], [0.55, 1.36], [0.62, 0.98], [0, 0.76]], [[0, 0.76], [0.66, 0.66], [0.72, 0.1], [0, 0]]], grows: [['eye', 0, 0.42, 1.4, -0.2, 0.75], ['whip', 0, 0, 0, 2.7, 0.5]] },
  { wide: 0.9, species: 14, skin: 0, strokes: [[[0, 0], [0, 0.7], [0, 1.4]], [[0, 1.4], [0.6, 1.34], [0.62, 0.8], [0, 0.72]], [[0.2, 0.7], [0.45, 0.35], [0.68, 0]]], grows: [['horn', 0, 0.1, 1.45, 0.2, 0.6]] },
  { wide: 0.4, species: 3, skin: 1, strokes: [[[0, 0], [0, 0.5], [0, 0.98]]], grows: [['eye', 0, 0, 1.12, 0, 1]] },
  { wide: 0.95, species: 20, skin: 5, strokes: [[[0, 0], [0, 0.7], [0, 1.4]], [[0, 1.4], [0.35, 0.7], [0.7, 0]], [[0.7, 0], [0.7, 0.7], [0.7, 1.4]]], grows: [['feeler', 0, 0.7, 1.45, -0.3, 0.7]] },
  { wide: 0.85, species: 25, skin: 2, strokes: [[[0.6, 1.4], [0.05, 1.36], [0, 0.7], [0.05, 0.04], [0.62, 0]], [[0, 0.72], [0.25, 0.73], [0.5, 0.72]]], grows: [['frill', 0, 0, 0.9, 1.5, 0.5]] },
  { wide: 0.8, species: 11, skin: 0, strokes: [[[0, 0], [0, 0.7], [0.03, 1.36], [0.62, 1.4]], [[0, 0.74], [0.25, 0.75], [0.48, 0.74]]], grows: [['fuzz', 0, 0.3, 1.45, 0, 0.6]] },
  { wide: 1.1, species: 6, skin: 4, strokes: [[[0.42, 1.4], [0.02, 1.05], [0.02, 0.35], [0.42, 0], [0.82, 0.35], [0.82, 1.05], [0.42, 1.4]]], grows: [['rasp', 0, 0.42, 0.7, 0, 0]] },
  { wide: 0.78, species: 17, skin: 3, strokes: [[[0, 1.4], [0, 0.7], [0.03, 0.05], [0.6, 0]]], grows: [['spike', 0, 0, 1.45, 0, 0.6]] },
  { wide: 0.9, species: 28, skin: 5, strokes: [[[0, 0], [0, 0.7], [0, 1.4]], [[0.66, 1.4], [0.3, 0.86], [0.05, 0.66]], [[0.22, 0.8], [0.45, 0.4], [0.7, 0]]], grows: [['eye', 1, 0.66, 1.42, -0.4, 0.6], ['whip', 1, 0.7, 0, -2.4, 0.4]] },
]
const WIDTH = LETTERS.reduce((sum, { wide }) => sum + wide, 0) - 0.2
const UP = new Vector3(0, 0, 1)

function letterGeometry({ strokes, grows }: (typeof LETTERS)[number]) {
  const m = new Mesher()
  for (const stroke of strokes) {
    const points: V3[] = stroke.map(([x, y]) => [x, y - 0.7, 0])
    m.tube(points, (u) => 0.15 + 0.035 * Math.sin(u * Math.PI), SLOT.body, 0, undefined, 0, 26)
    for (const end of [points[0], points.at(-1)!]) m.ball(end, 0.155, SLOT.body)
  }
  for (const [type, form, x, y, lean, size] of grows) {
    if (size) m.add(partShape(type, form), new Matrix4().compose(new Vector3(x, y - 0.7, 0.06), new Quaternion().setFromAxisAngle(UP, lean), new Vector3().setScalar(size)))
  }
  if (!grows[0][5]) {
    // The O is all eye.
    m.ball([0.42, 0, -0.02], 0.3, SLOT.eyeWhite)
  }
  return m.build()
}

export function Wordmark() {
  const group = useRef<Group>(null)
  const letters = useMemo(() => {
    let x = -WIDTH / 2
    return LETTERS.map((letter) => {
      const design = starterDesign()
      design.paint = { ...SPECIES[letter.species].design.paint, clear: 0.2 }
      design.body.skin = letter.skin
      const material = creatureMaterial(design)
      material.uniforms.uInside.value = [-1, -1, -1, -1]
      const at = x
      x += letter.wide
      return { at, material, geometry: letterGeometry(letter) }
    })
  }, [])
  useEffect(() => () => letters.forEach(({ material, geometry }) => { material.dispose(); geometry.dispose() }), [letters])

  useFrame(({ clock, camera, size, pointer }, delta) => {
    if (!group.current) return
    const time = clock.elapsedTime
    const high = 2 * 7 * Math.tan((20 / 180) * Math.PI)
    const wide = (high * size.width) / size.height
    const scale = Math.min(0.82, (wide * 0.86) / WIDTH)
    group.current.position.set(camera.position.x, camera.position.y + high * 0.2, camera.position.z - 7)
    group.current.scale.setScalar(scale)
    group.current.children.forEach((child, i) => {
      child.position.set(letters[i].at, Math.sin(time * 1.1 + i * 0.8) * 0.06, 0)
      child.rotation.set(0.05, -0.12 + pointer.x * 0.18, Math.sin(time * 0.8 + i * 1.3) * 0.045)
      letters[i].material.uniforms.uSwim.value = 0.05
      paddle(letters[i].material, delta)
      letters[i].material.uniforms.uLook.value.set(pointer.x * 1.6 - (letters[i].at / WIDTH) * 2, pointer.y * 1.4 - 0.6, 1.2)
    })
  })
  return (
    <group ref={group}>
      {letters.map(({ at, geometry, material }) => (
        <group key={at}>
          <mesh geometry={geometry} material={material} frustumCulled={false} />
          <mesh geometry={geometry} material={inkOf(material, 0.006)} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}
