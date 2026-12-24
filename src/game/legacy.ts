import { statsOf } from '../creature/stats'
import type { Game } from './store'
import { TREE } from './tree'

/**
 * How a life in the water shapes what comes after. Everything the player does
 * leans on four scales. Where a scale rests decides which gift the kind would
 * carry into a many-celled age. That age is only imagined here, not built.
 */
export const AXES = ['diet', 'temper', 'motion', 'bond'] as const
export type Axis = (typeof AXES)[number]
export type Side = 0 | 1 | 2

export interface LegacyInfo {
  name: string
  /** What it would mean in the imagined next age. */
  later: string
  /** What it does right away when carried into a new run. */
  now: string
}

export const LEGACIES: Record<Axis, readonly [LegacyInfo, LegacyInfo, LegacyInfo]> = {
  diet: [
    { name: 'Grinder', later: 'Lives on tough plants others cannot chew', now: 'Plants grow you 15% faster' },
    { name: 'Open menu', later: 'Eats anything, so it rarely starves', now: 'Meals heal you more' },
    { name: 'First jaws', later: 'Starts with a strong bite, but must hunt', now: 'Bite 15% harder' },
  ],
  temper: [
    { name: 'Watcher', later: 'Strangers let it come close', now: 'Study creatures twice as fast' },
    { name: 'Wary', later: 'Knows friend from danger sooner', now: 'Hunters notice you later' },
    { name: 'Dreaded', later: 'Small animals flee, big ones test it', now: 'You look bigger to hunters' },
  ],
  motion: [
    { name: 'Thick hide', later: 'Shrugs off blows, but walks slowly', now: 'Hits hurt 12% less' },
    { name: 'Sure feet', later: 'Moves equally well on sand and in water', now: '12% more health' },
    { name: 'Quick limbs', later: 'Starts with a sprint few can match', now: 'Swim 8% faster' },
  ],
  bond: [
    { name: 'Own master', later: 'One big body that needs nobody', now: '15% more health' },
    { name: 'Loose pack', later: 'Meets its own kind to hunt, then parts', now: 'Partners share less of your food' },
    { name: 'Many as one', later: 'Lives in a herd that shares its food', now: 'Start with a daughter cell' },
  ],
}

export const AXIS_NAMES: Record<Axis, readonly [string, string]> = {
  diet: ['Plants', 'Meat'],
  temper: ['Gentle', 'Fierce'],
  motion: ['Sturdy', 'Swift'],
  bond: ['Alone', 'Together'],
}

export interface Turn {
  id: string
  name: string
  now: string
  push: Partial<Record<Axis, number>>
}

/** One fork in the road after each layer. Every choice helps now and leans the scales for good. */
export const TURNS: readonly (readonly Turn[])[] = [
  [
    { id: 'graze', name: 'Live off green', now: 'Plants grow you 30% faster', push: { diet: -0.45, temper: -0.15 } },
    { id: 'scavenge', name: 'Waste nothing', now: 'Bodies leave more meat, and meals heal more', push: { bond: 0.2, motion: -0.15 } },
    { id: 'hunt', name: 'Taste for blood', now: 'Bite 25% harder', push: { diet: 0.45, temper: 0.2 } },
  ],
  [
    { id: 'stand', name: 'Stand firm', now: 'Hits hurt 20% less', push: { motion: -0.5 } },
    { id: 'bluff', name: 'Puff up', now: 'You look a quarter bigger to hunters', push: { temper: -0.3, bond: -0.15 } },
    { id: 'flee', name: 'Slip away', now: 'Dashes come back 35% sooner', push: { motion: 0.5 } },
  ],
  [
    { id: 'alone', name: 'Need nobody', now: '25% more health', push: { bond: -0.5, temper: 0.1 } },
    { id: 'trade', name: 'Fair trade', now: 'Partners share none of your food', push: { bond: 0.3, temper: -0.25 } },
    { id: 'family', name: 'Stay close', now: 'A daughter cell swims with you', push: { bond: 0.5 } },
  ],
  [
    { id: 'learn', name: 'Look closer', now: 'Studying pays triple DNA', push: { temper: -0.45 } },
    { id: 'change', name: 'Keep changing', now: 'One more mutation in every layer', push: { motion: 0.25, diet: 0.1 } },
    { id: 'rule', name: 'Take over', now: 'Beaten creatures pay 60% more DNA', push: { temper: 0.45, diet: 0.15 } },
  ],
]

export const turnById = (id: string) => TURNS.flat().find((turn) => turn.id === id)

export interface Tally {
  plant: number
  meat: number
  kill: number
  giant: number
  study: number
  dash: number
  kept: number
  eaten: number
  death: number
  /** Creatures won over by calling. */
  friend: number
  /** Cysts cracked open. */
  pod: number
}

export const emptyTally = (): Tally => ({ plant: 0, meat: 0, kill: 0, giant: 0, study: 0, dash: 0, kept: 0, eaten: 0, death: 0, friend: 0, pod: 0 })

const clamp = (value: number) => Math.max(-1, Math.min(1, value))

type Life = Pick<Game, 'tally' | 'turns' | 'design' | 'owned' | 'partners'>

/** Where one scale rests, from -1 to 1, and what put it there. */
export function leaning(game: Life, axis: Axis) {
  const { tally: t, owned } = game
  // Habits alone reach 0.7 of the way, so a choice can always still tip the scale.
  let value = 0
  if (axis === 'diet') value = ((t.meat * 1.3 - t.plant) / (t.meat * 1.3 + t.plant + 14)) * 0.7
  if (axis === 'temper') {
    const fierce = t.kill + t.giant * 3
    const gentle = t.study * 1.5 + t.friend * 3
    value = ((fierce - gentle) / (fierce + gentle + 6)) * 0.7
  }
  if (axis === 'motion') {
    const { speed, guard } = statsOf(game.design)
    const swift = TREE.filter((n) => n.branch === 'move' && n.cost > 0 && owned.includes(n.id)).length
    const sturdy = TREE.filter((n) => n.branch === 'fight' && n.cost > 0 && owned.includes(n.id)).length
    const built = (speed - 3.6) / 4 - guard * 0.22 + ((swift - sturdy) / (swift + sturdy + 4)) * 0.5
    value = Math.max(-0.7, Math.min(0.7, built))
  }
  if (axis === 'bond') {
    const near = t.kept * 1.2 + t.friend * 0.7 + game.partners.length + (owned.includes('twin1') ? 2 : 0) + (owned.includes('twin2') ? 2 : 0)
    const apart = t.eaten * 1.6 + 1.2
    value = ((near - apart) / (near + apart + 2)) * 0.7
  }
  for (const id of game.turns) value += turnById(id)?.push[axis] ?? 0
  return clamp(value)
}

export interface Legacy extends LegacyInfo {
  axis: Axis
  side: Side
  value: number
  /** One to three: how deeply it is set. */
  strength: number
}

export function legacyOf(game: Life, axis: Axis): Legacy {
  const value = leaning(game, axis)
  const side: Side = value < -0.3 ? 0 : value > 0.3 ? 2 : 1
  const strength = side === 1 ? (Math.abs(value) < 0.12 ? 2 : 1) : Math.abs(value) > 0.8 ? 3 : Math.abs(value) > 0.55 ? 2 : 1
  return { ...LEGACIES[axis][side], axis, side, value, strength }
}

export const legaciesOf = (game: Life) => AXES.map((axis) => legacyOf(game, axis))

export const legacyId = ({ axis, side }: Pick<Legacy, 'axis' | 'side'>) => `${axis}${side}`
export function legacyInfo(id: string): (LegacyInfo & { axis: Axis; side: Side }) | null {
  const axis = AXES.find((name) => id.startsWith(name))
  if (!axis) return null
  const side = Number(id.slice(-1)) as Side
  return LEGACIES[axis][side] ? { ...LEGACIES[axis][side], axis, side } : null
}
