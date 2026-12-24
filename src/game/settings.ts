import { useSyncExternalStore } from 'react'

/** Choices about the game itself. They outlive any one kind. */
export interface Settings {
  /** Volumes from 0 to 1. */
  music: number
  effects: number
  shake: boolean
  /** Less flashing and pulsing. */
  still: boolean
  /** 0 gentle, 1 natural, 2 harsh. */
  hard: 0 | 1 | 2
}

export const HARDNESS = [
  { name: 'Gentle', hurt: 0.55, loss: 0, note: 'Bites hurt half as much. Dying costs nothing.' },
  { name: 'Natural', hurt: 1, loss: 0.1, note: 'Dying costs a tenth of your growth.' },
  { name: 'Harsh', hurt: 1.45, loss: 0.25, note: 'Bites hurt more. Dying costs a quarter.' },
] as const

const KEY = 'brinefolk-settings'
const DEFAULTS: Settings = { music: 0.6, effects: 0.9, shake: true, still: false, hard: 1 }

function load(): Settings {
  try {
    return { ...DEFAULTS, still: matchMedia('(prefers-reduced-motion: reduce)').matches, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

let settings = load()
const listeners = new Set<() => void>()
export const getSettings = () => settings

export function setSettings(change: Partial<Settings>) {
  settings = { ...settings, ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  listeners.forEach((listener) => listener())
}

export const useSettings = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getSettings)
