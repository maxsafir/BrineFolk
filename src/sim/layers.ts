import { randomDesign, seeded, type Habit } from '../creature/random'

/**
 * Five layers of water, from the dark floor to the sunlit surface. Each one
 * has its own colors, scenery, creatures and one rule that changes how you play.
 */
export const LAYERS = [
  { name: 'The Silt', hint: 'Warm vents cough up food', low: '#1a0f33', mid: '#7a2c3f', high: '#f0913a', accent: '#ffb02e', dark: 0.6, need: 350, wonder: 'vents', deed: { count: 12, label: 'Eat food from the vents' } },
  { name: 'Glowbeds', hint: 'Touch a spark to scare hunters', low: '#0d0a35', mid: '#0c4a6b', high: '#17a08a', accent: '#7dffd0', dark: 0.72, need: 620, wonder: 'sparks', deed: { count: 6, label: 'Touch sparks' } },
  { name: 'Rose Haze', hint: 'Ride the currents', low: '#3b1259', mid: '#d1446a', high: '#ffb37f', accent: '#ffe2b0', dark: 0.2, need: 800, wonder: 'currents', deed: { count: 45, label: 'Ride the currents' } },
  { name: 'Greenlight', hint: 'Dash to shake off viruses', low: '#07364a', mid: '#2f8f4a', high: '#ecdf55', accent: '#f6ffb0', dark: 0.1, need: 950, wonder: 'viruses', deed: { count: 16, label: 'Shake off viruses' } },
  { name: 'Skin of the Sea', hint: 'Sunbeams burn bare skin', low: '#1c2f86', mid: '#1f9cc4', high: '#8fe0cf', accent: '#fff3b0', dark: 0, need: 1080, wonder: 'beams', deed: { count: 7, label: 'Cross the sunbeams' } },
] as const

/** Everything shrinks by this much around you when you rise a layer. */
export const RISE_SCALE = 0.42

/** Your length in millionths of a meter when you start. Real single cells span about 2 to 200. */
const START_MICRONS = 5
export const micronsAt = (layer: number, scale = 1) => (START_MICRONS * scale) / RISE_SCALE ** layer

const HABITS: Habit[] = ['grazer', 'grazer', 'hunter', 'grazer', 'hunter']

/** Named by hand, from the smallest to the largest. */
const NAMES = [
  'Pipnose', 'Grubbin', 'Snick', 'Dapplewump', 'Thornbelly', 'Moss Bishop', 'Loll', 'Gullet Jack', 'Puddling', 'Vinegar Tom',
  'Lampgoose', 'Beadle', 'Rakejaw', 'Slow Aunt', 'Hookmother', 'Pinafore', 'Petal Drift', 'Red Clerk', 'Umberlope', 'Longsnip',
  'Bottlepod', 'Mumblecap', 'Sourmouth', 'Tansy Hulk', 'Glasswort Eel', 'Parasol Cow', 'Lullabell', 'Knucklefin', 'Cathedral', 'Widowspoon',
  'Great Dumb Bell', 'Moonpuller',
]

/** One line each for the field book. */
const NOTES = [
  'Always hungry, never for long', 'Eats on the move', 'Small bite, large opinion of it', 'Bumps into things on purpose',
  'Hungriest just after lunch', 'Slow, solemn and full of greens', 'Would rather drift', 'Swallows first, regrets later',
  'Follows anyone who is kind to it', 'Nobody visits twice', 'Panics in every direction', 'Has one favorite rock',
  'Bites the water to keep in practice', 'Arrives after the food is gone', 'Patient. That is the worst part', 'A very tidy eater',
  'Goes where the water goes', 'Counts you before it eats you', 'Startles, flees, forgets why', 'Starts with the tail. Yours',
  'Hums when it is full', 'Talks to its food', 'Has never once been full', 'Does not notice small things, such as you',
  'Comes back to where it last saw you', 'Grazes from end to end, then turns around', 'Others sleep near it. Nobody knows why', 'Picks fights, wins half',
  'So big that it has weather', 'Rarely seen twice by the same creature', 'Has not had a thought since spring', 'The tide may be its fault',
]

/** Each species has one true size, so yesterday's giant is today's snack. */
export const SPECIES = Array.from({ length: 32 }, (_, i) => {
  const habit = HABITS[i % HABITS.length]
  const tier = Math.max(0, Math.min(4, Math.floor((i - 3) / 4.27)))
  return { index: i, name: NAMES[i], note: NOTES[i], habit, tier, design: randomDesign(seeded(i * 131 + 7), { habit, tier, richness: 0.45 + i * 0.017 }), size: 0.34 * 1.225 ** i }
})

/** Every layer is climbed in three growth spurts. After each, everything around you is a third of a layer smaller. */
export const SPURTS = 3
export const spurtsDone = (layer: number, growth: number) => Math.min(SPURTS - 1, Math.floor((growth / LAYERS[layer].need) * SPURTS + 1e-6))

/** Species you can meet in a layer, with their size next to yours. Part of a layer counts too: 1.33 is one spurt into the second. */
export const speciesIn = (layer: number, smallest = 0.3) =>
  SPECIES.map((species) => ({ ...species, scale: species.size * RISE_SCALE ** layer })).filter(({ scale }) => scale > smallest && scale < 2.7)

/** Species you leave behind in size at each spurt of a layer: the first number is the spurt, from 1 to 3. */
export const outgrownAt = (layer: number, spurt: number) => {
  const [before, after] = [spurt - 1, spurt].map((s) => RISE_SCALE ** (layer + s / SPURTS))
  return SPECIES.filter(({ size }) => size * before >= 1 && size * after < 1).map(({ index }) => index)
}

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
