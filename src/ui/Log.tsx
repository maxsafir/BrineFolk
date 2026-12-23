import { speciesThumb } from '../editor/thumbs'
import { setGame, useGame } from '../game/store'
import { LAYERS, SPECIES, micronsAt } from '../sim/layers'
import { Icon } from './icons'

/** Two digits are plenty for a size measured under a microscope. */
export function sizeLabel(microns: number) {
  const step = 10 ** Math.floor(Math.log10(microns) - 1)
  const rounded = Math.round(microns / step) * step
  return rounded >= 1000 ? `${(rounded / 1000).toFixed(1)} mm` : `${Math.round(rounded)} µm`
}

/** Every species in the water, as pictures. Unknown ones stay in shadow. */
export function Log() {
  const { studied } = useGame()
  return (
    <main className="log">
      <header>
        <Icon name="log" />
        <h1>{studied.length}<small>/{SPECIES.length}</small></h1>
        <button className="round" onClick={() => setGame({ mode: 'play' })} aria-label="Back to the water" title="Back to the water" autoFocus>
          <Icon name="close" />
        </button>
      </header>
      <ul>
        {SPECIES.map(({ index, design, size, habit, tier }) => {
          const known = studied.includes(index)
          const { mid, low } = LAYERS[tier]
          return (
            <li key={index} className={known ? '' : 'unknown'} style={{ background: `linear-gradient(${mid}, ${low})` }}>
              <img src={speciesThumb(index, design)} alt={known ? `A ${habit === 'hunter' ? 'hunter' : 'plant eater'}` : 'Not studied yet'} />
              {known && <span><Icon name={habit === 'hunter' ? 'bite' : 'plant'} />{sizeLabel(micronsAt(0, size * design.body.length))}</span>}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
