import { SKINS, type GeneType, type Organelle, type PartType } from './design'

/**
 * Names, energy needs and one short true fact for everything the player can add.
 * Facts are about real cells and have sources in docs/microbial-phase.md.
 */
export interface Entry {
  name: string
  /** Energy it uses while fitted. */
  cost: number
  fact: string
}

export const PARTS: Record<PartType, Entry> = {
  rasp: { name: 'Plant mouth', cost: 14, fact: 'Eats plants' },
  snapper: { name: 'Meat mouth', cost: 24, fact: 'Bites creatures and eats meat' },
  siphon: { name: 'Drinking mouth', cost: 30, fact: 'Sucks in what is ahead, and holds on to prey. Dash to let go' },
  vortex: { name: 'Whirl mouth', cost: 30, fact: 'Spins water to draw in plants from all around' },
  whip: { name: 'Tail', cost: 18, fact: 'Pushes best pointing straight back' },
  fuzz: { name: 'Hairs', cost: 14, fact: 'Quick turns from many tiny oars' },
  frill: { name: 'Fin', cost: 20, fact: 'Steady turns and longer dashes' },
  gasbag: { name: 'Float', cost: 24, fact: 'Gas pockets lift real microbes too' },
  spike: { name: 'Spike', cost: 20, fact: 'Hurts whatever touches the tip' },
  plate: { name: 'Armor', cost: 24, fact: 'Softens every hit, but adds weight' },
  dart: { name: 'Stinger', cost: 34, fact: 'Fires back when bitten, like Paramecium' },
  cloud: { name: 'Poison puffer', cost: 38, fact: 'Press Q to leave a poison cloud' },
  eye: { name: 'Eye', cost: 12, fact: 'Some real single cells have one' },
  lantern: { name: 'Glow', cost: 20, fact: 'Lights the dark, but draws attention' },
  sunpatch: { name: 'Sun catcher', cost: 28, fact: 'Heals in light. Works best on top' },
  lasso: { name: 'Lasso', cost: 32, fact: 'Reels in food. Haptophyte algae have one' },
  horn: { name: 'Horn', cost: 22, fact: 'Makes you look too big to swallow' },
  sucker: { name: 'Sucker', cost: 18, fact: 'Rest on rocks: heal fast, and hunters look past you' },
  jet: { name: 'Jet', cost: 32, fact: 'Dashes hit harder and blast back whatever follows' },
  feeler: { name: 'Feeler', cost: 14, fact: 'Feels hunters coming before you can see them' },
}

export interface GeneInfo extends Entry {
  color: string
  fits: readonly PartType[]
}

const MOUTHS = ['rasp', 'snapper', 'siphon', 'vortex'] as const
const MOVERS = ['whip', 'fuzz', 'frill', 'gasbag'] as const
const ALL: readonly PartType[] = [...MOUTHS, ...MOVERS, 'spike', 'plate', 'dart', 'cloud', 'eye', 'lantern', 'sunpatch', 'lasso', 'horn', 'sucker', 'jet', 'feeler']

export const GENES: Record<GeneType, GeneInfo> = {
  boost: { name: 'Boost', color: '#ff9a3d', cost: 26, fits: ALL, fact: 'Stronger part, less health' },
  crust: { name: 'Crust', color: '#efe2cc', cost: 20, fits: ALL, fact: 'Adds protection and weight' },
  surge: { name: 'Surge', color: '#ffe14d', cost: 28, fits: MOVERS, fact: 'Dash more often, turn slower' },
  leech: { name: 'Leech', color: '#ff4d6d', cost: 34, fits: MOUTHS, fact: 'Bites heal you, but hurt less' },
  slick: { name: 'Slick', color: '#74d4ff', cost: 28, fits: [...MOVERS, 'plate', 'spike', 'jet', 'horn'], fact: 'Slips through water, protects less' },
  venom: { name: 'Venom', color: '#a8f03c', cost: 38, fits: ['snapper', 'siphon', 'spike', 'dart', 'cloud', 'lasso'], fact: 'Poison keeps working, first hit is weaker' },
  shock: { name: 'Shock', color: '#c79bff', cost: 42, fits: ['snapper', 'spike', 'plate', 'dart', 'lantern', 'lasso'], fact: 'Stuns for a moment, costs you speed' },
  regrow: { name: 'Regrow', color: '#7dffb8', cost: 30, fits: ALL, fact: 'Heals you slowly, part works a little less' },
  lean: { name: 'Lean', color: '#d7dcff', cost: 5, fits: ALL, fact: 'Part needs half the energy, but is weaker' },
}

export const INSIDES: Record<Organelle, Entry & { color: string }> = {
  power: { name: 'Powerhouse', color: '#ff7a3d', cost: 34, fact: 'Mitochondria: more speed and dashes' },
  store: { name: 'Storage bubble', color: '#8fd9ff', cost: 28, fact: 'Vacuole: more health' },
  stone: { name: 'Balance stone', color: '#e9d8ff', cost: 32, fact: 'Feels which way is down: sharper turns' },
  core: { name: 'Second core', color: '#ff6fc8', cost: 46, fact: 'Ciliates have two nuclei: more DNA from food' },
  green: { name: 'Green body', color: '#7be05a', cost: 44, fact: 'Chloroplast: heals in light' },
}

export const SKIN_INFO: Record<(typeof SKINS)[number], Entry> = {
  jelly: { name: 'Jelly', cost: 0, fact: 'Heals quickly' },
  hide: { name: 'Hide', cost: 30, fact: 'Tougher, and heals slowly' },
  slime: { name: 'Slime', cost: 42, fact: 'Slips through water. Viruses lose their grip' },
  glass: { name: 'Glass', cost: 60, fact: 'Diatoms build glass shells: strong but heavy' },
  chalk: { name: 'Chalk plates', cost: 48, fact: 'Coccolith shells: keep out sunburn and most viruses' },
  velvet: { name: 'Velvet', cost: 40, fact: 'A coat of tiny hairs: quicker, and feels more' },
}
