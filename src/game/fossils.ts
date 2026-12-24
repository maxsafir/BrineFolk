import type { Design } from '../creature/design'
import { legaciesOf, legacyId } from './legacy'
import type { Game } from './store'

/** Every finished kind leaves a fossil, kept apart from the running game. */
export interface Fossil {
  name: string
  design: Design
  legacies: string[]
  minutes: number
  studied: number
}

const KEY = 'brinefolk-fossils'
const MOST = 12

export function loadFossils(): Fossil[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function leaveFossil(game: Game) {
  const fossil: Fossil = {
    name: game.name,
    design: game.design,
    legacies: legaciesOf(game).map(legacyId),
    minutes: Math.max(1, Math.round(game.seconds / 60)),
    studied: game.studied.length,
  }
  try {
    localStorage.setItem(KEY, JSON.stringify([fossil, ...loadFossils()].slice(0, MOST)))
  } catch {
    // Storage can be refused. The run still ends well.
  }
}
