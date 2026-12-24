import { useSyncExternalStore } from 'react'
import { ORGANELLES, reserveIds, starterDesign, type Design } from '../creature/design'
import { deedGoal, speciesIn } from '../sim/layers'
import { leaveFossil } from './fossils'
import { TURNS, emptyTally, type Tally } from './legacy'
import { PARTNER_MEAL, type PartnerId } from './partners'
import { STARTERS, TREE, isOpen, nodeById, priceOf, type TraitId } from './tree'

export type Mode = 'title' | 'intro' | 'play' | 'pause' | 'edit' | 'log' | 'life' | 'fossils' | 'finale' | 'end'

/** Something worth remembering, for the life story. */
export interface Moment {
  layer: number
  kind: 'evolve' | 'mutation' | 'gene' | 'giant' | 'kept' | 'eaten' | 'turn' | 'death' | 'deed' | 'friend'
  id: string
}

export const DEEDS = ['study', 'giant', 'wonder'] as const
export type Deed = (typeof DEEDS)[number]
/** How many of the three deeds a layer asks for before it lets you rise. */
export const DEEDS_NEEDED = 2

export interface Game {
  mode: Mode
  /** What the player calls their kind. */
  name: string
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
  /** Progress on this layer's three deeds. */
  deeds: Readonly<Record<Deed, number>>
  /** The choice made after each finished layer. */
  turns: readonly string[]
  /** Tiny guests that were kept. */
  partners: readonly PartnerId[]
  /** A guest waiting for a decision. The water stands still meanwhile. */
  offer: PartnerId | null
  /** A gift carried over from an earlier run. */
  heirloom: string | null
  /** Species won over by calling. They never hunt you. */
  friends: readonly number[]
  tally: Readonly<Tally>
  story: readonly Moment[]
  /** The body as it was when each layer ended. */
  portraits: readonly Design[]
  /** Three saved bodies to switch between. */
  wardrobe: readonly (Design | null)[]
  /** Time spent swimming. */
  seconds: number
  /** Set once the surface is reached, so a kind leaves only one fossil. */
  finished: boolean
  muted: boolean
}

const KEY = 'brinefolk-save-2'
const START_DNA = 14

const START = ['Bri', 'Sal', 'Mo', 'Ku', 'Neri', 'Vel', 'Ola', 'Pim', 'Zu', 'Talo']
const MIDDLE = ['bo', 'la', 'ri', 'mu', 'ne', 'wa', 'shi', 'do']
const END = ['p', 'nk', 'lo', 'ra', 'x', 'mi', 'ngo', 'sk']
export const inventName = () => {
  const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]
  return pick(START) + pick(MIDDLE) + pick(END)
}

const newGame = (): Game => ({
  mode: 'title',
  name: inventName(),
  design: starterDesign(),
  layer: 0,
  growth: 0,
  dna: START_DNA,
  owned: STARTERS,
  fresh: [],
  studied: [],
  mutations: 0,
  deeds: { study: 0, giant: 0, wonder: 0 },
  turns: [],
  partners: [],
  offer: null,
  heirloom: null,
  friends: [],
  tally: emptyTally(),
  story: [],
  portraits: [],
  wardrobe: [null, null, null],
  seconds: 0,
  finished: false,
  muted: false,
})

function load(): Game {
  try {
    const saved = localStorage.getItem(KEY)
    if (!saved) return newGame()
    const game: Game = { ...newGame(), ...JSON.parse(saved), mode: 'title', offer: null }
    game.tally = { ...emptyTally(), ...game.tally }
    // A choice cannot be owed for layers that were finished before choices existed.
    if (game.turns.length < game.layer - 1) game.turns = [...game.turns, ...TURNS.slice(game.turns.length, game.layer - 1).map(() => '')]
    // Species studied in this layer before goals existed still count.
    if (!('deeds' in JSON.parse(saved))) {
      const below = game.layer ? speciesIn(game.layer - 1).map(({ index }) => index) : []
      const met = speciesIn(game.layer).filter(({ index }) => game.studied.includes(index) && !below.includes(index)).length
      game.deeds = { ...game.deeds, study: Math.min(met, deedGoal(game.layer, 'study')) }
    }
    reserveIds(game.design)
    for (const design of game.wardrobe) if (design) reserveIds(design)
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

const MOST_MOMENTS = 160

export function remark(kind: Moment['kind'], id = '') {
  setGame({ story: [...game.story, { layer: game.layer, kind, id }].slice(-MOST_MOMENTS) })
}

export const count = (key: keyof Tally, by = 1) => setGame({ tally: { ...game.tally, [key]: game.tally[key] + by } })

function grant(id: string, kind: Moment['kind']) {
  if (has(id)) return
  setGame({ owned: [...game.owned, id], fresh: [...game.fresh, id] })
  remark(kind, id)
}

/** Buys a branch. Returns false when it is closed or too dear. */
export function evolve(id: string) {
  const n = nodeById(id)
  if (!n || !isOpen(n, game.owned)) return false
  const price = priceOf(n, game.owned)
  if (game.dna < price) return false
  setGame({ dna: game.dna - price })
  grant(id, 'evolve')
  return true
}

/** A free, random change. Only branches you could grow next can appear. */
export function mutate() {
  const open = TREE.filter((n) => isOpen(n, game.owned) && n.cost < 60)
  setGame({ mutations: game.mutations + 1 })
  if (!open.length) return null
  const { id } = open[Math.floor(Math.random() * open.length)]
  grant(id, 'mutation')
  return id
}

/** Takes a gene straight from another species, wherever it sits on the tree. */
export const absorb = (id: string) => grant(id, 'gene')

/** How much a body can keep running. Parts, genes, skins and insides all use some. */
export const energyOf = (state: Pick<Game, 'layer' | 'owned'>) =>
  72 + state.layer * 34 + (state.owned.includes('room1') ? 40 : 0) + (state.owned.includes('room2') ? 60 : 0)

export function enterLayer(layer: number) {
  setGame({
    layer, growth: 0, mutations: 0, deeds: { study: 0, giant: 0, wonder: 0 },
    dna: game.dna + 14 + layer * 4, portraits: [...game.portraits, game.design],
  })
}

/** The fork in the road that is still waiting for an answer, if any. */
export const pendingTurn = ({ turns, layer }: Pick<Game, 'turns' | 'layer'>) => (turns.length < layer ? TURNS[turns.length] : null)

export function takeTurn(id: string) {
  if (!pendingTurn(game)) return
  setGame({ turns: [...game.turns, id] })
  remark('turn', id)
}

export const seatsOf = (owned: readonly string[]) => 2 + (owned.includes('seat') ? 1 : 0)

/** Answers a waiting guest: keep it, in place of another if need be, or eat it. */
export function answerOffer(keep: boolean, instead?: PartnerId) {
  const { offer, partners } = game
  if (!offer) return
  if (keep) {
    const stay = partners.filter((id) => id !== instead)
    if (stay.length >= seatsOf(game.owned)) return
    setGame({ partners: [...stay, offer], offer: null })
    count('kept')
    remark('kept', offer)
  } else {
    setGame({ offer: null, dna: game.dna + PARTNER_MEAL })
    count('eaten')
    remark('eaten', offer)
  }
}

/** The surface is reached. The kind turns to stone and is remembered. */
export function finish() {
  if (!game.finished) {
    setGame({ finished: true, portraits: [...game.portraits, game.design] })
    leaveFossil(game)
  }
  setGame({ mode: 'finale' })
}

export const restart = (heirloom: string | null = null) => setGame({ ...newGame(), muted: game.muted, heirloom, mode: 'intro' })

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useGame = () => useSyncExternalStore(subscribe, getGame)
export const ownedInsides = (owned: readonly string[]) => ORGANELLES.filter((id) => owned.includes(id))
