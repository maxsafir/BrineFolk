export const SITES = ['tail', 'shape', 'sensors', 'coat', 'feeding', 'power'] as const
export type Site = (typeof SITES)[number]

export const SITE_NAMES: Record<Site, string> = {
  tail: 'Tail',
  shape: 'Shape',
  sensors: 'Sensors',
  coat: 'Coat',
  feeding: 'Feeding',
  power: 'Power',
}

/** How many sites can differ from the starting cell at once. */
export const ROOM = 4

/** Every trait is a multiplier on the starting cell, except light, which is energy per second. */
export interface Traits {
  speed: number
  turning: number
  swimCost: number
  restCost: number
  scent: number
  meal: number
  reach: number
  guard: number
  light: number
}

export const BASE_TRAITS: Traits = {
  speed: 1,
  turning: 1,
  swimCost: 1,
  restCost: 1,
  scent: 1,
  meal: 1,
  reach: 1,
  guard: 1,
  light: 0,
}

export const TRAIT_NAMES: Record<keyof Traits, string> = {
  speed: 'Swim speed',
  turning: 'Turning',
  swimCost: 'Energy to swim',
  restCost: 'Energy at rest',
  scent: 'Sense of smell',
  meal: 'Energy per meal',
  reach: 'Food reach',
  guard: 'Protection',
  light: 'Energy from light',
}

/** Traits where a higher number is worse for the player. */
export const COSTS: ReadonlySet<keyof Traits> = new Set(['swimCost', 'restCost'])

export interface Gene {
  id: string
  site: Site
  name: string
  /** What changed in the DNA, in plain words. */
  change: string
  /** What that does to the body. */
  result: string
  traits: Partial<Traits>
}

export const GENES = [
  {
    id: 'tail-bundle',
    site: 'tail',
    name: 'Tail bundle',
    change: 'The tail gene switches on more strongly.',
    result: 'Several tails twist together and push harder, but they are expensive to build and spin.',
    traits: { speed: 1.35, swimCost: 1.45 },
  },
  {
    id: 'short-tail',
    site: 'tail',
    name: 'Short tail',
    change: 'The tail gene switches on more weakly.',
    result: 'A stubby tail is slow but cheap to run.',
    traits: { speed: 0.8, swimCost: 0.6 },
  },
  {
    id: 'long-thread',
    site: 'shape',
    name: 'Long thread',
    change: 'The gene that splits the cell runs late.',
    result: 'The body keeps growing longer. Hunters struggle to swallow it, and it struggles to turn.',
    traits: { guard: 1.6, turning: 0.6 },
  },
  {
    id: 'round-body',
    site: 'shape',
    name: 'Round body',
    change: 'The gene that holds the body long is lost.',
    result: 'A ball turns easily, but has less skin for soaking up food.',
    traits: { turning: 1.5, meal: 0.8 },
  },
  {
    id: 'extra-sensors',
    site: 'sensors',
    name: 'Extra sensors',
    change: 'The scent gene is copied twice.',
    result: 'More sensors at the front pick up fainter scents. All of them need upkeep.',
    traits: { scent: 1.8, restCost: 1.5 },
  },
  {
    id: 'fewer-sensors',
    site: 'sensors',
    name: 'Fewer sensors',
    change: 'A scent gene is lost.',
    result: 'The cell smells less, and saves the energy it spent on smelling.',
    traits: { scent: 0.6, restCost: 0.5 },
  },
  {
    id: 'thick-coat',
    site: 'coat',
    name: 'Thick coat',
    change: 'The coat gene never switches off.',
    result: 'A deep jelly layer softens attacks and drags through the water.',
    traits: { guard: 1.8, speed: 0.85 },
  },
  {
    id: 'sticky-threads',
    site: 'coat',
    name: 'Sticky threads',
    change: 'A coat gene is picked up from a neighbor.',
    result: 'Fine threads catch food from farther away and slow the cell down.',
    traits: { reach: 1.6, speed: 0.9 },
  },
  {
    id: 'hungry-pumps',
    site: 'feeding',
    name: 'Hungry pumps',
    change: 'The food pump gene is copied twice.',
    result: 'The cell takes more from each meal, but the pumps never rest.',
    traits: { meal: 1.5, restCost: 1.6 },
  },
  {
    id: 'light-catcher',
    site: 'power',
    name: 'Light catcher',
    change: 'A light gene is picked up from a neighbor.',
    result: 'Spots in the skin turn light into a trickle of energy, and leave less room for feeding.',
    traits: { light: 0.7, meal: 0.75 },
  },
] as const satisfies readonly Gene[]

export type GeneId = (typeof GENES)[number]['id']
export type Genome = Partial<Record<Site, GeneId>>

export const geneById = (id: GeneId): Gene => GENES.find((gene) => gene.id === id)!

export function traitsOf(genome: Genome): Traits {
  const traits = { ...BASE_TRAITS }
  for (const id of Object.values(genome)) {
    for (const [key, value] of Object.entries(geneById(id).traits) as [keyof Traits, number][]) {
      if (key === 'light') traits.light += value
      else traits[key] *= value
    }
  }
  return traits
}
