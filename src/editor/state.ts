import { useSyncExternalStore } from 'react'
import type { Design, Part, PartType } from '../creature/design'
import { getGame, setGame } from '../game/store'
import { play } from '../game/audio'
import { costOf, designCost } from '../creature/stats'

export type Tab = 'parts' | 'shape' | 'paint'

interface EditorState {
  tab: Tab
  selected: number | null
  /** The design as it would be with the part under the pointer, for the meters. */
  preview: Design | null
  canUndo: boolean
  /** Counts refused actions, so the DNA counter can shake. */
  refused: number
}

let state: EditorState = { tab: 'parts', selected: null, preview: null, canUndo: false, refused: 0 }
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
  setEditor({ tab: 'parts', selected: null, preview: null, canUndo: false })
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
export const freeDna = (design = getGame().design) => getGame().dna - designCost(design)

export const canAfford = (item: Pick<Part, 'type' | 'form' | 'size'>, instead?: Part) =>
  freeDna() + (instead ? costOf(instead) : 0) >= costOf(item)

export function changePart(id: number, change: Partial<Part>) {
  const { design } = getGame()
  const item = design.parts.find((p) => p.id === id)
  if (!item) return false
  const next = { ...item, ...change }
  if (costOf(next) > costOf(item) && !canAfford(next, item)) return false
  setDesign({ ...design, parts: design.parts.map((p) => (p.id === id ? next : p)) })
  return true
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
