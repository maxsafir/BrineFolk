import { useEffect } from 'react'
import { MEALS_TO_DIVIDE, setBuilderOpen, useProgress } from '../game/store'

export function Hud() {
  const { energy, meals, offers, found, hasPartner } = useProgress()
  const ready = offers.length > 0

  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if (event.code === 'KeyG') setBuilderOpen(true)
    }
    window.addEventListener('keydown', open)
    return () => window.removeEventListener('keydown', open)
  }, [])

  let hint = 'Your core glows when the scent of food grows stronger. Follow it.'
  if (energy === 0) hint = 'Out of energy. Drift slowly to the nearest food.'
  else if (ready) hint = 'You have grown enough to divide. Open your genes and choose a change.'
  else if (hasPartner) hint = 'The green cell lives inside you now, and feeds you light.'
  else if (found.length > 0) hint = 'Somewhere past the grains, a green cell is living on light. Find it.'

  return (
    <div className="hud">
      <label>
        Energy <meter min={0} max={100} value={energy} />
      </label>
      <label>
        Growth <meter min={0} max={MEALS_TO_DIVIDE} value={meals} />
      </label>
      <p>{hint}</p>
      <button className={ready ? 'ready' : undefined} onClick={() => setBuilderOpen(true)}>
        {ready ? 'Divide' : 'Genes'} (G)
      </button>
      <p className="keys">W swim, A/D turn, Space rise, Shift sink</p>
    </div>
  )
}
