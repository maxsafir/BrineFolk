import { useEffect, useState } from 'react'

/** Tracks which physical keys are down, by KeyboardEvent.code. */
export function useHeldKeys(): ReadonlySet<string> {
  const [held] = useState(() => new Set<string>())

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLButtonElement) return
      if (event.code === 'Space') event.preventDefault()
      held.add(event.code)
    }
    const up = (event: KeyboardEvent) => held.delete(event.code)
    const clear = () => held.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [held])

  return held
}
