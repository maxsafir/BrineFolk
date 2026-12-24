/**
 * Tiny guests that can live on or in the player. Each one can be eaten for
 * DNA or kept for its help, and every kept guest shares the food.
 */
export const PARTNERS = {
  rowers: { name: 'Rowers', color: '#ff9f4a', now: 'Swim 12% faster', fact: 'Bacteria row the termite microbe Mixotricha along' },
  greens: { name: 'Green guests', color: '#7be05a', now: 'Grow a little by themselves', fact: 'Algae inside some Paramecium share their sugar' },
  lamps: { name: 'Night lights', color: '#8ffbe0', now: 'Hunters notice you later', fact: 'Glowing bacteria hide a squid’s shadow' },
  guards: { name: 'Bodyguards', color: '#c79bff', now: 'Hits hurt 18% less', fact: 'The ciliate Euplotidium wears bacteria that fire at hunters' },
  cleaners: { name: 'Cleaners', color: '#ffe14d', now: 'Poison and viruses fade fast', fact: 'Helpful microbes can keep harmful ones out' },
  brewers: { name: 'Brewers', color: '#ff7ac6', now: '20% more DNA from food', fact: 'Some microbes live off each other’s leftovers' },
} as const

export type PartnerId = keyof typeof PARTNERS
export const PARTNER_IDS = Object.keys(PARTNERS) as PartnerId[]
/** What each kept guest takes from your meals. */
export const SHARE = 0.06
/** What eating one is worth. */
export const PARTNER_MEAL = 12
