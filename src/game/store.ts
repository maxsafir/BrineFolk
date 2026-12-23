import { useSyncExternalStore } from 'react'
import { PART_TYPES, reserveIds, starterDesign, type Design, type PartType } from '../creature/design'
import { PARTS } from '../creature/stats'

export type Mode = 'title' | 'play' | 'edit' | 'end'

export interface Game {
  mode: Mode
  design: Design
  layer: number
  /** Food eaten toward the next layer. */
  growth: number
  /** All DNA earned so far. Parts are paid for from this and refunded in full. */
  dna: number
  unlocked: readonly PartType[]
  /** Parts found since the editor was last open. */
  fresh: readonly PartType[]
  muted: boolean
}

const KEY = 'brinefolk-save-1'
const START_DNA = 46

const unlockedAt = (layer: number) => PART_TYPES.filter((type) => PARTS[type].layer <= layer)

const newGame = (): Game => ({
  mode: 'title',
  design: starterDesign(),
  layer: 0,
  growth: 0,
  dna: START_DNA,
  unlocked: unlockedAt(0),
  fresh: [],
  muted: false,
})

function load(): Game {
  try {
    const saved = localStorage.getItem(KEY)
    if (!saved) return newGame()
    const game: Game = { ...newGame(), ...JSON.parse(saved), mode: 'title' }
    reserveIds(game.design)
    return game
  } catch {
    return newGame()
  }
}

let game = load()
const listeners = new Set<() => void>()

export const getGame = () => game

export function setGame(change: Partial<Game>) {
  game = { ...game, ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(game))
  } catch {
    // Private windows can refuse storage. The game still works without saving.
  }
  listeners.forEach((listener) => listener())
}

export function unlock(types: readonly PartType[]) {
  const added = types.filter((type) => !game.unlocked.includes(type))
  if (added.length) setGame({ unlocked: [...game.unlocked, ...added], fresh: [...game.fresh, ...added] })
}

export function enterLayer(layer: number) {
  setGame({ layer, growth: 0, dna: game.dna + 25 })
  unlock(unlockedAt(layer))
}

export const restart = () => setGame({ ...newGame(), muted: game.muted, mode: 'edit' })

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useGame = () => useSyncExternalStore(subscribe, getGame)
