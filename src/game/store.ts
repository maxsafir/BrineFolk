import { useSyncExternalStore } from 'react'
import { Vector3 } from 'three'
import { BASE_TRAITS, GENES, ROOM, geneById, traitsOf, type GeneId, type Genome, type Site } from './genes'

const DRAIN_REST = 0.4
const DRAIN_SWIM = 2.1
const PARTNER_DRAIN_FACTOR = 0.5
const PARTNER_INCOME = 1
const MEAL_ENERGY = 6
const BITE_ENERGY = 18
const OFFER_SIZE = 3
export const MEALS_TO_DIVIDE = 5

/** Per-frame values. Read these inside useFrame, never during render. */
export const cell = {
  position: new Vector3(),
  energy: 60,
  /** -1 to 1: is the food scent falling or rising compared with a moment ago? */
  scentTrend: 0,
  traits: BASE_TRAITS,
}

/** Values the interface shows. Changing them re-renders subscribers. */
export interface Progress {
  energy: number
  /** Meals since the last division. */
  meals: number
  hasPartner: boolean
  builderOpen: boolean
  genome: Genome
  found: readonly GeneId[]
  /** Gene changes to choose from. Not empty means the cell is ready to divide. */
  offers: readonly GeneId[]
}

let progress: Progress = {
  energy: cell.energy,
  meals: 0,
  hasPartner: false,
  builderOpen: false,
  genome: {},
  found: [],
  offers: [],
}
const listeners = new Set<() => void>()

function publish(change: Partial<Progress>) {
  progress = { ...progress, ...change }
  cell.traits = traitsOf(progress.genome)
  listeners.forEach((listener) => listener())
}

function setEnergy(value: number) {
  cell.energy = Math.min(100, Math.max(0, value))
  const shown = Math.round(cell.energy)
  if (shown !== progress.energy) publish({ energy: shown })
}

export function spendEnergy(swimming: boolean, delta: number) {
  const { restCost, swimCost, light } = cell.traits
  let drain = DRAIN_REST * restCost + (swimming ? DRAIN_SWIM * swimCost : 0)
  let income = light
  if (progress.hasPartner) {
    drain *= PARTNER_DRAIN_FACTOR
    income += PARTNER_INCOME
  }
  setEnergy(cell.energy + (income - drain) * delta)
}

function drawOffers(): GeneId[] {
  const pool = GENES.map((gene) => gene.id).filter((id) => !progress.found.includes(id))
  const drawn: GeneId[] = []
  while (drawn.length < OFFER_SIZE && pool.length > 0) {
    drawn.push(...pool.splice(Math.floor(Math.random() * pool.length), 1))
  }
  return drawn
}

export function eatMeal() {
  setEnergy(cell.energy + MEAL_ENERGY * cell.traits.meal)
  const meals = Math.min(MEALS_TO_DIVIDE, progress.meals + 1)
  const ready = meals === MEALS_TO_DIVIDE && progress.offers.length === 0
  publish({ meals, offers: ready ? drawOffers() : progress.offers })
}

export function takeBite() {
  setEnergy(cell.energy - BITE_ENERGY / cell.traits.guard)
}

export function joinPartner() {
  if (!progress.hasPartner) publish({ hasPartner: true })
}

export function setBuilderOpen(builderOpen: boolean) {
  publish({ builderOpen })
}

export const isPaused = () => progress.builderOpen

export function hasRoom(genome: Genome, site: Site) {
  return site in genome || Object.keys(genome).length < ROOM
}

/** Puts a found gene in its site, or returns the site to the starting version. */
export function setGene(site: Site, id: GeneId | null) {
  const genome = { ...progress.genome }
  if (id === null) delete genome[site]
  else if (progress.found.includes(id) && hasRoom(genome, site)) genome[site] = id
  publish({ genome })
}

/** Divides, keeping one of the offered changes. It is worn at once if there is room. */
export function divideWith(id: GeneId) {
  if (!progress.offers.includes(id)) return
  publish({ found: [...progress.found, id], offers: [], meals: 0 })
  setGene(geneById(id).site, id)
}

export function useProgress() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => progress,
  )
}
