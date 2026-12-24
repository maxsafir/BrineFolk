import { randomDesign, seeded, type Habit } from '../creature/random'

/**
 * Five layers of water, from the dark floor to the sunlit surface. Each one
 * has its own colors, scenery, creatures and one rule that changes how you play.
 */
export const LAYERS = [
  { name: 'The Silt', hint: 'Warm vents cough up food', low: '#2b0f36', mid: '#7a2850', high: '#ff8552', accent: '#ffc46b', dark: 0.6, need: 115, wonder: 'vents', deed: { count: 12, label: 'Eat food from the vents' } },
  { name: 'Glowbeds', hint: 'Touch a spark to scare hunters', low: '#130b45', mid: '#4a2596', high: '#d45cf0', accent: '#8ffbe0', dark: 0.72, need: 180, wonder: 'sparks', deed: { count: 6, label: 'Touch sparks' } },
  { name: 'Rose Haze', hint: 'Ride the currents', low: '#5c1f55', mid: '#e0607a', high: '#ffc08a', accent: '#fff0c9', dark: 0.26, need: 230, wonder: 'currents', deed: { count: 45, label: 'Ride the currents' } },
  { name: 'Greenlight', hint: 'Dash to shake off viruses', low: '#143f3a', mid: '#5f9f45', high: '#f6e27a', accent: '#fbffd0', dark: 0.14, need: 275, wonder: 'viruses', deed: { count: 16, label: 'Shake off viruses' } },
  { name: 'Skin of the Sea', hint: 'Sunbeams burn bare skin', low: '#4f56c9', mid: '#b99af0', high: '#fff1c4', accent: '#ffffff', dark: 0, need: 290, wonder: 'beams', deed: { count: 7, label: 'Cross the sunbeams' } },
] as const

/** Everything shrinks by this much around you when you rise a layer. */
export const RISE_SCALE = 0.42

/** Your length in millionths of a meter when you start. Real single cells span about 2 to 200. */
const START_MICRONS = 5
export const micronsAt = (layer: number, scale = 1) => (START_MICRONS * scale) / RISE_SCALE ** layer

const HABITS: Habit[] = ['grazer', 'grazer', 'hunter', 'grazer', 'hunter']

/** Each species has one true size, so yesterday's giant is today's snack. */
export const SPECIES = Array.from({ length: 32 }, (_, i) => {
  const habit = HABITS[i % HABITS.length]
  const tier = Math.max(0, Math.min(4, Math.floor((i - 3) / 4.27)))
  return { index: i, habit, tier, design: randomDesign(seeded(i * 131 + 7), { habit, tier, richness: 0.45 + i * 0.017 }), size: 0.34 * 1.225 ** i }
})

/** Species you can meet in a layer, with their size next to yours. */
export const speciesIn = (layer: number) =>
  SPECIES.map((species) => ({ ...species, scale: species.size * RISE_SCALE ** layer })).filter(({ scale }) => scale > 0.3 && scale < 2.7)

/** One giant per layer is worth hunting. It carries genes you do not have. */
export const eliteOf = (layer: number) => {
  const kinds = speciesIn(layer).filter(({ habit }) => habit === 'hunter')
  return kinds.reduce((best, kind) => (Math.abs(kind.scale - 1.5) < Math.abs(best.scale - 1.5) ? kind : best))
}

/** Giants that drift far behind the action, hinting at what is next. */
export const giantsFor = (layer: number) => [0, 2, 3, 5].map((step) => SPECIES[Math.min(SPECIES.length - 1, 11 + layer * 4 + step)])

/** How much of each deed a layer asks for. */
export const deedGoal = (layer: number, deed: 'study' | 'giant' | 'wonder') =>
  deed === 'study' ? (layer === 0 ? 5 : 3) : deed === 'giant' ? 1 : LAYERS[layer].deed.count
