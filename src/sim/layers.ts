import { randomDesign, seeded, type Habit } from '../creature/random'

/** Five layers of water, from the dark floor to the sunlit surface. */
export const LAYERS = [
  { name: 'The Silt', low: '#2b0f36', mid: '#7a2850', high: '#ff8552', accent: '#ffc46b', dark: 0.62, need: 40 },
  { name: 'Glowbeds', low: '#1b1150', mid: '#6a2c9c', high: '#ff6fb5', accent: '#ffd6f2', dark: 0.5, need: 55 },
  { name: 'Rose Haze', low: '#5c1f55', mid: '#e0607a', high: '#ffc08a', accent: '#fff0c9', dark: 0.3, need: 70 },
  { name: 'Greenlight', low: '#1d4a3a', mid: '#6faa4b', high: '#f6e27a', accent: '#fbffd0', dark: 0.16, need: 75 },
  { name: 'Skin of the Sea', low: '#5b5fc7', mid: '#c8a2f0', high: '#fff1c4', accent: '#ffffff', dark: 0, need: 85 },
] as const

/** Everything shrinks by this much around you when you rise a layer. */
export const RISE_SCALE = 0.42

const HABITS: Habit[] = ['grazer', 'grazer', 'hunter', 'grazer', 'hunter']

/** Each species has one true size, so yesterday's giant is today's snack. */
export const SPECIES = Array.from({ length: 32 }, (_, i) => {
  const habit = HABITS[i % HABITS.length]
  return { habit, design: randomDesign(seeded(i * 97 + 11), habit, 0.35 + i * 0.022), size: 0.34 * 1.225 ** i }
})

/** Species you can meet in a layer, with their size next to yours. */
export const speciesIn = (layer: number) =>
  SPECIES.map((species) => ({ ...species, scale: species.size * RISE_SCALE ** layer })).filter(
    ({ scale }) => scale > 0.3 && scale < 2.7,
  )

/** Giants that drift far behind the action, hinting at what is next. */
export const giantsFor = (layer: number) => [0, 2, 3, 5].map((step) => SPECIES[Math.min(SPECIES.length - 1, 11 + layer * 4 + step)])
