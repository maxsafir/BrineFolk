import { useSyncExternalStore } from 'react'

/** Short picture notes that slide in while swimming. */
export interface News {
  key: number
  kind: 'mutation' | 'gene' | 'species' | 'giant' | 'deed' | 'friend' | 'foe' | 'bigger' | 'feast'
  id: string
}

let items: News[] = []
let keys = 0
const listeners = new Set<() => void>()

const set = (next: News[]) => {
  items = next
  listeners.forEach((listener) => listener())
}

export function announce(kind: News['kind'], id: string) {
  const key = ++keys
  set([...items.slice(-2), { key, kind, id }])
  setTimeout(() => set(items.filter((item) => item.key !== key)), 4600)
}

export const useNews = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => items)
