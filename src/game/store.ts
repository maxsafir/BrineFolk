import { useSyncExternalStore } from 'react'
import { ORGANELLES, reserveIds, starterDesign, type Design } from '../creature/design'
import { STARTERS, TREE, isOpen, nodeById, priceOf, type TraitId } from './tree'

export type Mode = 'title' | 'play' | 'edit' | 'log' | 'end'

export interface Game {
  mode: Mode
  design: Design
  layer: number
  /** Food eaten toward the next layer. */
  growth: number
  /** Unspent DNA. Meals give fractions, so show it rounded down. */
  dna: number
  /** Everything evolved so far, by tree id. Also holds starting skins. */
  owned: readonly string[]
  /** Evolved since the editor was last open. */
  fresh: readonly string[]
  /** Species met and studied, by number. */
  studied: readonly number[]
  /** How many free mutations have happened in this layer. */
  mutations: number
  muted: boolean
}

const KEY = 'brinefolk-save-2'
const START_DNA = 14

const newGame = (): Game => ({
  mode: 'title',
  design: starterDesign(),
  layer: 0,
  growth: 0,
  dna: START_DNA,
  owned: STARTERS,
  fresh: [],
  studied: [],
  mutations: 0,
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

let saving: number | null = null

function save() {
  saving = null
  try {
    localStorage.setItem(KEY, JSON.stringify(game))
  } catch {
    // Private windows can refuse storage. The game still works without saving.
  }
}
window.addEventListener('pagehide', save)

export function setGame(change: Partial<Game>) {
  game = { ...game, ...change }
  saving ??= window.setTimeout(save, 400)
  listeners.forEach((listener) => listener())
}

export const has = (id: string) => game.owned.includes(id)
export const hasTrait = (id: TraitId) => game.owned.includes(id)

function grant(id: string) {
  if (has(id)) return
  setGame({ owned: [...game.owned, id], fresh: [...game.fresh, id] })
}

/** Buys a branch. Returns false when it is closed or too dear. */
export function evolve(id: string) {
  const n = nodeById(id)
  if (!n || !isOpen(n, game.owned)) return false
  const price = priceOf(n, game.owned)
  if (game.dna < price) return false
  setGame({ dna: game.dna - price })
  grant(id)
  return true
}

/** A free, random change. Only branches you could grow next can appear. */
export function mutate() {
  const open = TREE.filter((n) => isOpen(n, game.owned) && n.cost < 60)
  setGame({ mutations: game.mutations + 1 })
  if (!open.length) return null
  const { id } = open[Math.floor(Math.random() * open.length)]
  grant(id)
  return id
}

/** Takes a gene straight from another species, wherever it sits on the tree. */
export const absorb = (id: string) => grant(id)

/** How much a body can keep running. Parts, genes, skins and insides all use some. */
export const energyOf = (state: Pick<Game, 'layer' | 'owned'>) =>
  72 + state.layer * 34 + (state.owned.includes('room1') ? 40 : 0) + (state.owned.includes('room2') ? 60 : 0)

export function enterLayer(layer: number) {
  setGame({ layer, growth: 0, mutations: 0, dna: game.dna + 14 + layer * 4 })
}

export const restart = () => setGame({ ...newGame(), muted: game.muted, mode: 'edit' })

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useGame = () => useSyncExternalStore(subscribe, getGame)

export const ownedInsides = (owned: readonly string[]) => ORGANELLES.filter((id) => owned.includes(id))
