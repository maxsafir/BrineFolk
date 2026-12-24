import { GENES, INSIDES, PARTS, SKIN_INFO } from '../creature/catalog'
import { SKINS, type GeneType, type Organelle, type PartType } from '../creature/design'

/**
 * The tree of life the player grows. DNA buys branches for good, and most of
 * them unlock something to build with. There is never enough DNA for them all.
 */
export type Branch = 'feed' | 'move' | 'fight' | 'live'

export const TRAITS = {
  gut: { name: 'Quick gut', fact: 'Food heals more and grows you faster' },
  scent: { name: 'Food scent', fact: 'Points to food you cannot see yet' },
  quiet: { name: 'Quiet swimming', fact: 'Hunters notice you later' },
  shade: { name: 'Sunscreen', fact: 'Harsh light no longer burns' },
  memory: { name: 'Virus memory', fact: 'Like CRISPR: viruses barely hurt' },
  room1: { name: 'More energy', fact: 'Room for more parts' },
  room2: { name: 'Even more energy', fact: 'Room for many more parts' },
  seat: { name: 'Open door', fact: 'Room for a third partner' },
  rage: { name: 'Cornered', fact: 'Badly hurt? You bite much harder' },
  rush: { name: 'Sugar rush', fact: 'Every meal gives a burst of speed' },
  twin1: { name: 'Daughter cell', fact: 'A small copy of you fights along' },
  twin2: { name: 'Second daughter', fact: 'Staying together is how bodies began' },
} as const
export type TraitId = keyof typeof TRAITS

export type Gives =
  | { kind: 'part'; id: PartType }
  | { kind: 'gene'; id: GeneType }
  | { kind: 'inside'; id: Organelle }
  | { kind: 'skin'; id: (typeof SKINS)[number] }
  | { kind: 'trait'; id: TraitId }

export interface TreeNode {
  id: string
  branch: Branch
  parent: string | null
  cost: number
  /** Place in the drawing: turn in degrees from the top, and rings from the middle. */
  angle: number
  ring: number
  gives: Gives
}

const node = (branch: Branch, kind: Gives['kind'], id: string, parent: string | null, cost: number, angle: number, ring: number): TreeNode => ({
  id, branch, parent, cost, angle, ring, gives: { kind, id } as Gives,
})

export const TREE: TreeNode[] = [
  node('live', 'part', 'eye', null, 0, 0, 0),
  node('feed', 'part', 'rasp', null, 0, 120, 0),
  node('move', 'part', 'whip', null, 0, 240, 0),

  node('feed', 'part', 'snapper', 'rasp', 16, 62, 1),
  node('feed', 'part', 'vortex', 'rasp', 18, 112, 1),
  node('feed', 'part', 'siphon', 'snapper', 34, 50, 2),
  node('feed', 'gene', 'leech', 'snapper', 38, 73, 2),
  node('feed', 'part', 'lasso', 'vortex', 38, 97, 2),
  node('feed', 'trait', 'gut', 'vortex', 30, 121, 2),
  node('feed', 'gene', 'venom', 'siphon', 58, 63, 3),
  node('feed', 'inside', 'core', 'gut', 54, 110, 3),

  node('move', 'part', 'fuzz', 'whip', 12, 248, 1),
  node('move', 'part', 'frill', 'whip', 18, 298, 1),
  node('move', 'gene', 'surge', 'fuzz', 32, 238, 2),
  node('move', 'inside', 'power', 'fuzz', 36, 261, 2),
  node('move', 'inside', 'stone', 'frill', 32, 285, 2),
  node('move', 'part', 'gasbag', 'frill', 32, 309, 2),
  node('move', 'gene', 'slick', 'surge', 46, 246, 3),
  node('move', 'skin', 'slime', 'gasbag', 50, 300, 3),

  node('fight', 'part', 'spike', 'rasp', 18, 158, 1),
  node('fight', 'part', 'plate', 'whip', 22, 204, 1),
  node('fight', 'part', 'dart', 'spike', 42, 145, 2),
  node('fight', 'part', 'cloud', 'dart', 56, 136, 3),
  node('fight', 'gene', 'shock', 'dart', 64, 160, 3),
  node('fight', 'gene', 'crust', 'plate', 26, 169, 2),
  node('fight', 'skin', 'hide', 'plate', 32, 193, 2),
  node('fight', 'trait', 'memory', 'crust', 38, 186, 3),
  node('fight', 'skin', 'glass', 'hide', 66, 201, 3),

  node('live', 'gene', 'boost', 'eye', 24, 20, 1),
  node('live', 'part', 'lantern', 'eye', 16, 340, 1),
  node('live', 'trait', 'scent', 'lantern', 18, 333, 2),
  node('live', 'part', 'sunpatch', 'lantern', 36, 356, 2),
  node('live', 'trait', 'room1', 'boost', 34, 16, 2),
  node('live', 'inside', 'store', 'boost', 28, 34, 2),
  node('live', 'trait', 'quiet', 'scent', 32, 322, 3),
  node('live', 'inside', 'green', 'sunpatch', 52, 342, 3),
  node('live', 'trait', 'shade', 'sunpatch', 30, 2, 3),
  node('live', 'trait', 'room2', 'room1', 60, 20, 3),
  node('live', 'trait', 'twin1', 'store', 68, 38, 3),
  node('live', 'trait', 'twin2', 'twin1', 96, 30, 4),

  node('move', 'part', 'sucker', 'whip', 16, 273, 1),
  node('move', 'part', 'jet', 'power', 46, 266, 3),
  node('move', 'skin', 'velvet', 'stone', 44, 283, 3),
  node('move', 'trait', 'rush', 'slick', 62, 243, 4),
  node('fight', 'part', 'horn', 'plate', 30, 219, 2),
  node('fight', 'skin', 'chalk', 'horn', 58, 219, 3),
  node('fight', 'trait', 'rage', 'shock', 64, 158, 4),
  node('live', 'part', 'feeler', 'eye', 14, 0, 1),
  node('live', 'gene', 'regrow', 'store', 48, 50, 3),
  node('feed', 'gene', 'lean', 'gut', 44, 124, 3),
  node('feed', 'trait', 'seat', 'core', 60, 106, 4),
]

export const STARTERS = ['eye', 'rasp', 'whip', 'jelly']

export const nodeById = (id: string) => TREE.find((n) => n.id === id)

export function describe({ kind, id }: Gives): { name: string; fact: string } {
  if (kind === 'part') return PARTS[id]
  if (kind === 'gene') return GENES[id]
  if (kind === 'inside') return INSIDES[id]
  if (kind === 'skin') return SKIN_INFO[id]
  return TRAITS[id]
}

/** Every branch you grow makes the next ones a little dearer. */
export const priceOf = (n: TreeNode, owned: readonly string[]) => Math.round(n.cost * (1 + 0.035 * (owned.length - STARTERS.length)))

export const isOpen = (n: TreeNode, owned: readonly string[]) => !owned.includes(n.id) && (n.parent === null || owned.includes(n.parent))

/** Rivals answer whatever you lean on: how many branches you own on each side. */
export function pressure(owned: readonly string[]) {
  const count: Record<Branch, number> = { feed: 0, move: 0, fight: 0, live: 0 }
  for (const n of TREE) if (n.cost > 0 && owned.includes(n.id)) count[n.branch]++
  return count
}
