import { useSyncExternalStore } from 'react'
import { LIMITS, newPartId, type Design, type Part, type PartType } from '../creature/design'
import { energyOf, getGame, setGame } from '../game/store'
import { play } from '../game/audio'
import { designCost } from '../creature/stats'

export type Tab = 'evolve' | 'parts' | 'shape' | 'insides' | 'paint'

interface EditorState {
  tab: Tab
  selected: number | null
  /** The branch of the tree being looked at. */
  node: string | null
  /** Which of the three places inside the cell is chosen. */
  inside: number
  /** The design as it would be with the part under the pointer, for the meters. */
  preview: Design | null
  canUndo: boolean
  /** Counts refused actions, so the counters can shake. */
  refused: number
}

let state: EditorState = { tab: 'evolve', selected: null, node: null, inside: 0, preview: null, canUndo: false, refused: 0 }
let history: Design[] = []
const listeners = new Set<() => void>()

export const getEditor = () => state
export function setEditor(change: Partial<EditorState>) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}
export const useEditor = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getEditor)

export function openEditor() {
  history = []
  setEditor({ tab: getGame().growth || getGame().layer ? 'evolve' : 'parts', selected: null, node: null, inside: 0, preview: null, canUndo: false, refused: 0 })
}

/** Call once before a change, so a whole drag undoes in one go. */
export function remember() {
  history.push(getGame().design)
  if (history.length > 60) history.shift()
  if (!state.canUndo) setEditor({ canUndo: true })
}

export function undo() {
  const last = history.pop()
  if (!last) return
  setGame({ design: last })
  setEditor({ canUndo: history.length > 0, selected: null })
  play('remove')
}

/** Drops the last remembered step when nothing came of it. */
export function forget() {
  history.pop()
  setEditor({ canUndo: history.length > 0 })
}

export const refuse = () => {
  setEditor({ refused: state.refused + 1 })
  play('remove')
}

export const setDesign = (design: Design) => setGame({ design })

/** A change fits when the body can still feed it, or when it lightens the load. */
export const fits = (next: Design, now = getGame().design) => {
  const cost = designCost(next)
  return cost <= energyOf(getGame()) || cost <= designCost(now)
}

/** Sets a design if there is enough energy for it. */
export function tryDesign(next: Design) {
  if (!fits(next)) return false
  setDesign(next)
  return true
}

/** Jumps from anything still locked to its place on the tree. */
export const showOnTree = (node: string) => {
  setEditor({ tab: 'evolve', node, selected: null, preview: null })
  play('tick')
}

/** Where a part goes when it is not dragged to a place. */
export function placeFor(type: PartType) {
  if (['rasp', 'snapper', 'siphon', 'vortex'].includes(type)) return { t: 1, a: 0 }
  if (type === 'whip') return { t: 0, a: 0 }
  return type === 'eye' ? { t: 0.76, a: 0.9 } : { t: 0.5, a: 0 }
}

/** A new part, or null when it does not fit. */
export function newPart(type: PartType): Part | null {
  const { design } = getGame()
  const item: Part = { id: newPartId(), type, form: 0, ...placeFor(type), size: 1, spin: 0, genes: [null, null] }
  return design.parts.length < LIMITS.parts && fits({ ...design, parts: [...design.parts, item] }) ? item : null
}

export function changePart(id: number, change: Partial<Part>) {
  const { design } = getGame()
  const item = design.parts.find((p) => p.id === id)
  if (!item) return false
  return tryDesign({ ...design, parts: design.parts.map((p) => (p.id === id ? { ...p, ...change } : p)) })
}

export function removePart(id: number) {
  const { design } = getGame()
  setDesign({ ...design, parts: design.parts.filter((p) => p.id !== id) })
  if (state.selected === id) setEditor({ selected: null })
}

/** What the pointer is carrying. `attached` parts are already in the design. */
export const carry: { part: Part | null; attached: boolean; isNew: boolean } = { part: null, attached: false, isNew: false }

/** Set by the scene, so the tray can hand a new part to the pointer. */
export const hands: { grab: (type: PartType, x: number, y: number) => void; drop: (type: PartType) => void } = {
  grab: () => {},
  drop: () => {},
}
