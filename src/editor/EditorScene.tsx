import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, Euler, Mesh, MeshBasicMaterial, Plane, Raycaster, Vector2, Vector3, type BufferGeometry, type Group } from 'three'
import { bodyMesh, creatureGeometry, placePart } from '../creature/build'
import { LIMITS, RINGS, type Part } from '../creature/design'
import { creatureMaterial, dress, inkOf, insidePlace, paddle } from '../creature/material'
import { partShape } from '../creature/parts'
import { centerAt, locate, pointAt, radiusAt, xAt } from '../creature/surface'
import { play } from '../game/audio'
import { getGame, useGame } from '../game/store'
import { Specks } from '../scene/Bits'
import { Coats } from '../scene/Partners'
import { carry, changePart, forget, getEditor, hands, newPart, refuse, remember, removePart, setDesign, setEditor, useEditor } from './state'

const SNAP = 0.55

/** The live creature on its turntable, and all pointer work for moving parts. */
export function EditorScene() {
  const { design, partners } = useGame()
  const { tab } = useEditor()
  const { camera, gl, size } = useThree()
  const table = useRef<Group>(null)
  const floating = useRef<Mesh>(null)
  const eyes = useRef({ x: 0, y: 0 })
  const feel = useRef({ parts: 0, hop: 0, sulk: 0 })
  const turn = useRef({ x: 0.12, y: -0.35, dragging: false })
  const material = useMemo(() => creatureMaterial(getGame().design), [])
  const bodyProxy = useMemo(() => new Mesh(undefined, new MeshBasicMaterial({ side: DoubleSide })), [])
  const geometry = creatureGeometry(design)

  // Edited bodies are short-lived, so free each one when the next replaces it.
  const last = useRef<BufferGeometry | null>(null)
  useEffect(() => {
    dress(material, design)
    const old = last.current
    last.current = geometry
    if (old && old !== geometry) old.dispose()
  }, [design, geometry, material])

  useEffect(() => {
    bodyProxy.geometry.dispose()
    bodyProxy.geometry = bodyMesh(design.body).build()
  }, [design.body, bodyProxy])

  useEffect(() => {
    camera.position.set(0, -0.25, 9)
    camera.rotation.set(0, 0, 0)
  }, [camera])

  useEffect(() => {
    const canvas = gl.domElement
    const ray = new Raycaster()
    const pointer = new Vector2()
    const facing = new Plane(new Vector3(0, 0, 1), 0)
    const spot = new Vector3()
    let lastX = 0
    let lastY = 0

    const aim = (x: number, y: number) => {
      const box = canvas.getBoundingClientRect()
      pointer.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2)
      ray.setFromCamera(pointer, camera)
    }

    /** Finds the skin under the pointer, or just beside it. */
    const findSkin = () => {
      const group = table.current!
      group.updateWorldMatrix(true, false)
      bodyProxy.matrixWorld.copy(group.matrixWorld)
      const { body } = getGame().design
      const hit = ray.intersectObject(bodyProxy, false)[0]
      if (hit) return locate(body, group.worldToLocal(hit.point.clone()))
      ray.ray.intersectPlane(facing, spot)
      const local = group.worldToLocal(spot.clone())
      const place = locate(body, local)
      return pointAt(body, place.t, place.a).distanceTo(local) < SNAP ? place : null
    }

    /** The part whose place on screen is closest to the pointer. */
    const findPart = (x: number, y: number): Part | null => {
      const box = canvas.getBoundingClientRect()
      const { body, parts } = getGame().design
      let best: Part | null = null
      let nearest = 46
      for (const item of parts) {
        for (const mirror of [false, true]) {
          const { position, normal } = placePart(body, item, mirror)
          const world = table.current!.localToWorld(position.addScaledVector(normal, 0.28 * item.size))
          const depth = world.z
          world.project(camera)
          const dx = ((world.x + 1) / 2) * box.width + box.left - x
          const dy = ((1 - world.y) / 2) * box.height + box.top - y
          const distance = Math.hypot(dx, dy) - depth * 6
          if (distance < nearest) {
            best = item
            nearest = distance
          }
        }
      }
      return best
    }

    const follow = (x: number, y: number) => {
      if (!carry.part) return
      aim(x, y)
      const place = findSkin()
      const { design: now } = getGame()
      if (place) {
        // Nudge onto the middle line when close to it, so single parts are easy.
        const z = pointAt(now.body, place.t, place.a).z
        const a = Math.abs(z) < 0.1 ? (Math.abs(place.a) < Math.PI / 2 ? 0 : Math.PI) : place.a
        const moved = { ...carry.part, t: place.t, a }
        const others = now.parts.filter((p) => p.id !== moved.id)
        if (!carry.attached) play('tick')
        carry.part = moved
        carry.attached = true
        setDesign({ ...now, parts: [...others, moved] })
      } else {
        if (carry.attached) removePart(carry.part.id)
        carry.attached = false
        ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -1.4), spot)
        floating.current?.position.copy(spot)
      }
    }

    const start = (item: Part, isNew: boolean) => {
      remember()
      carry.part = item
      carry.isNew = isNew
      carry.attached = !isNew
      if (floating.current) floating.current.geometry = partShape(item.type, item.form).build()
      setEditor({ selected: null, preview: null })
    }

    const release = () => {
      turn.current.dragging = false
      const { part, attached } = carry
      if (!part) return
      carry.part = null
      if (attached) {
        setEditor({ selected: part.id })
        play('place')
      } else {
        if (carry.isNew) forget()
        play('remove')
      }
    }

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      lastX = e.clientX
      lastY = e.clientY
      const touch = getEditor().tab === 'parts' || getEditor().tab === 'paint'
      const item = touch ? findPart(e.clientX, e.clientY) : null
      if (item && getEditor().tab === 'paint') setEditor({ selected: item.id })
      else if (item) start(item, false)
      else {
        turn.current.dragging = getEditor().tab !== 'shape'
        setEditor({ selected: null })
      }
    }
    const move = (e: PointerEvent) => {
      eyes.current = { x: e.clientX, y: e.clientY }
      if (carry.part) follow(e.clientX, e.clientY)
      else if (turn.current.dragging) {
        turn.current.y += (e.clientX - lastX) * 0.008
        turn.current.x = Math.max(-1.2, Math.min(1.2, turn.current.x + (e.clientY - lastY) * 0.006))
      } else if (e.target === canvas && (getEditor().tab === 'parts' || getEditor().tab === 'paint')) canvas.style.cursor = findPart(e.clientX, e.clientY) ? (getEditor().tab === 'parts' ? 'grab' : 'pointer') : 'default'
      lastX = e.clientX
      lastY = e.clientY
    }
    const wheel = (e: WheelEvent) => {
      const { selected } = getEditor()
      const item = getGame().design.parts.find((p) => p.id === selected)
      if (!item) return
      const next = Math.max(LIMITS.size[0], Math.min(LIMITS.size[1], item.size - Math.sign(e.deltaY) * 0.06))
      if (next !== item.size && !changePart(item.id, { size: next })) refuse()
    }

    hands.grab = (type, x, y) => {
      const item = newPart(type)
      if (!item) return refuse()
      start(item, true)
      follow(x, y)
    }
    // For the keyboard: puts the part on at once, in a sensible place.
    hands.drop = (type) => {
      const item = newPart(type)
      if (!item) return refuse()
      remember()
      setDesign({ ...getGame().design, parts: [...getGame().design.parts, item] })
      setEditor({ selected: item.id })
      play('place')
    }

    canvas.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    canvas.addEventListener('wheel', wheel, { passive: true })
    return () => {
      canvas.style.cursor = 'default'
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      canvas.removeEventListener('wheel', wheel)
    }
  }, [camera, gl, bodyProxy])

  const point = useMemo(() => new Vector3(), [])
  const gaze = useMemo(() => new Vector3(), [])
  const back = useMemo(() => new Euler(), [])
  useFrame(({ camera: cam }, rawDelta) => {
    const group = table.current
    if (!group) return
    const ease = 1 - Math.exp(-10 * Math.min(rawDelta, 0.1))
    const flat = tab === 'shape' || tab === 'insides'
    group.position.y += ((tab === 'evolve' ? -0.25 : 0) - group.position.y) * ease
    // The tree sits a little to the left, to leave room for the card.
    group.position.x += ((tab === 'evolve' ? (-45 / size.height) * 6.55 : 0) - group.position.x) * ease
    group.rotation.x += ((flat ? 0 : turn.current.x) - group.rotation.x) * ease
    group.rotation.y += ((flat ? 0 : turn.current.y) - group.rotation.y) * ease
    const fit = (tab === 'evolve' ? 0.36 : 1) * Math.min(1.25, 3.4 / getGame().design.body.length) * Math.min(1, size.width / size.height / 1.35)
    group.scale.setScalar(group.scale.x + (fit - group.scale.x) * ease)
    material.uniforms.uSwim.value = 0.12
    paddle(material, rawDelta)

    // It watches the pointer, hops when it gains something and sulks when it loses it.
    const now = getGame().design.parts.length
    const mood = feel.current
    if (now > mood.parts && mood.parts) mood.hop = 1
    if (now < mood.parts) mood.sulk = 1
    mood.parts = now
    mood.hop = Math.max(0, mood.hop - rawDelta * 2)
    mood.sulk = Math.max(0, mood.sulk - rawDelta * 1.4)
    if (tab !== 'evolve') {
      group.position.y += Math.sin(mood.hop * Math.PI) * 0.05
      const squash = Math.sin(mood.hop * Math.PI * 3) * 0.09 * mood.hop
      group.scale.set(group.scale.x, fit * (1 + squash), group.scale.z)
      group.rotation.z = Math.sin(mood.sulk * 40) * 0.05 * mood.sulk
    }
    point.set((eyes.current.x / size.width) * 2 - 1, 1 - (eyes.current.y / size.height) * 2, 0)
    gaze.set(point.x * 1.4 - 0.2, point.y * 1.2, 0.6).applyEuler(back.set(-group.rotation.x, -group.rotation.y, 0, 'YXZ')).normalize()
    material.uniforms.uLook.value.lerp(gaze, ease)
    material.uniforms.uMood.value = mood.sulk > 0 ? -0.9 * Math.min(1, mood.sulk * 2) : 0
    if (floating.current) floating.current.visible = carry.part !== null && !carry.attached

    // Pin the on-screen handles to the body.
    const { body, parts } = getGame().design
    for (const element of document.querySelectorAll<HTMLElement>('[data-pin]')) {
      const [kind, index] = element.dataset.pin!.split(':')
      const i = Number(index)
      const t = 0.06 + (i / (RINGS - 1)) * 0.88
      if (kind === 'part') {
        const item = parts.find((p) => p.id === i)
        if (!item) continue
        const { position, normal } = placePart(body, item)
        point.copy(position).addScaledVector(normal, 0.3 * item.size)
      } else if (kind === 'inside') insidePlace(body, i + 1, point)
      else if (kind === 'width') point.set(xAt(body, t), centerAt(body, t) + radiusAt(body, t) + 0.12, 0)
      else if (kind === 'curve') point.set(xAt(body, t), centerAt(body, t), 0)
      else point.set(xAt(body, 1) + 0.3, centerAt(body, 1), 0)
      group.localToWorld(point).project(cam)
      let x = ((point.x + 1) / 2) * size.width
      let y = ((1 - point.y) / 2) * size.height
      if (element.dataset.room) {
        // Keep the whole ring of buttons on screen.
        x = Math.max(250, Math.min(size.width - 260, x))
        y = Math.max(165, Math.min(size.height - 330, y))
      }
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
      element.style.visibility = 'visible'
    }
  })

  return (
    <>
      <Specks />
      <group ref={table}>
        <mesh geometry={geometry} material={material} frustumCulled={false} />
        <mesh geometry={geometry} material={inkOf(material)} frustumCulled={false} />
        <Coats partners={partners} body={design.body} />
      </group>
      <mesh ref={floating} material={material} visible={false} rotation={[0.3, -0.3, 0]} />
    </>
  )
}
