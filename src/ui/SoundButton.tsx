import { toggleSound } from '../game/audio'
import { useGame } from '../game/store'
import { Icon } from './icons'

export function SoundButton() {
  const { muted } = useGame()
  const label = muted ? 'Turn sound on' : 'Turn sound off'
  return (
    <button
      className={muted ? 'round sound off' : 'round sound'}
      aria-label={label}
      title={label}
      onClick={(e) => {
        toggleSound()
        // Let go of the button, so the space bar goes back to dashing.
        e.currentTarget.blur()
      }}
    >
      <Icon name={muted ? 'mute' : 'sound'} />
    </button>
  )
}
