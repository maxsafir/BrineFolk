import { useSyncExternalStore } from 'react'
import type { Gifts } from '../creature/heir'
import { AXES, legacyOf } from '../game/legacy'
import type { Game } from '../game/store'

/** The choice under the pointer on the life screen, so the descendant can show it first. */
let view: { trial: string | null } = { trial: null }
const listeners = new Set<() => void>()

export function tryOut(trial: string | null) {
  if (view.trial === trial) return
  view = { trial }
  listeners.forEach((listener) => listener())
}

export const useLifeView = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => view)

export const giftsOf = (game: Game) =>
  Object.fromEntries(AXES.map((axis) => {
    const { side, strength } = legacyOf(game, axis)
    return [axis, { side, strength }]
  })) as Gifts
