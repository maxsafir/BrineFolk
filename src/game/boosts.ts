import { SHARE } from './partners'
import type { Game } from './store'

/** Everything outside the body that changes how it does: turning points, partners and heirlooms. */
export interface Boosts {
  speed: number
  dash: number
  bite: number
  health: number
  /** Share of each hit that still hurts. */
  hurt: number
  /** Growth from plants, and from everything. */
  plants: number
  growth: number
  mealHeal: number
  dna: number
  prize: number
  studyPay: number
  studySpeed: number
  /** How far away hunters notice you, 1 for normal. */
  seen: number
  bulk: number
  chunks: number
  daughters: number
  mutations: number
  /** Growth each second in light. */
  green: number
  /** How strongly poison and viruses work. */
  sickness: number
}

let last: { turns: Game['turns']; partners: Game['partners']; heirloom: Game['heirloom']; boosts: Boosts } | null = null

export function boostsOf({ turns, partners, heirloom }: Pick<Game, 'turns' | 'partners' | 'heirloom'>): Boosts {
  if (last && last.turns === turns && last.partners === partners && last.heirloom === heirloom) return last.boosts
  const b: Boosts = {
    speed: 1, dash: 1, bite: 1, health: 1, hurt: 1, plants: 1, growth: 1, mealHeal: 1, dna: 1, prize: 1, studyPay: 1,
    studySpeed: 1, seen: 1, bulk: 1, chunks: 1, daughters: 0, mutations: 0, green: 0, sickness: 1,
  }
  const did = (id: string) => turns.includes(id)
  if (did('graze')) b.plants *= 1.3
  if (did('scavenge')) {
    b.chunks *= 1.6
    b.mealHeal *= 1.6
  }
  if (did('hunt')) b.bite *= 1.25
  if (did('stand')) b.hurt *= 0.8
  if (did('bluff')) b.bulk *= 1.25
  if (did('flee')) b.dash *= 1.35
  if (did('alone')) b.health *= 1.25
  if (did('family')) b.daughters += 1
  if (did('learn')) b.studyPay = 3
  if (did('change')) b.mutations += 1
  if (did('rule')) b.prize *= 1.6

  if (partners.includes('rowers')) b.speed *= 1.12
  if (partners.includes('greens')) b.green += 0.22
  if (partners.includes('lamps')) b.seen *= 0.75
  if (partners.includes('guards')) b.hurt *= 0.82
  if (partners.includes('cleaners')) b.sickness *= 0.4
  if (partners.includes('brewers')) b.dna *= 1.2
  if (!did('trade')) b.growth *= 1 - partners.length * SHARE * (heirloom === 'bond1' ? 0.4 : 1)

  if (heirloom === 'diet0') b.plants *= 1.15
  if (heirloom === 'diet1') b.mealHeal *= 1.6
  if (heirloom === 'diet2') b.bite *= 1.15
  if (heirloom === 'temper0') b.studySpeed *= 2
  if (heirloom === 'temper1') b.seen *= 0.8
  if (heirloom === 'temper2') b.bulk *= 1.15
  if (heirloom === 'motion0') b.hurt *= 0.88
  if (heirloom === 'motion1') b.health *= 1.12
  if (heirloom === 'motion2') b.speed *= 1.08
  if (heirloom === 'bond0') b.health *= 1.15
  if (heirloom === 'bond2') b.daughters += 1

  last = { turns, partners, heirloom, boosts: b }
  return b
}
