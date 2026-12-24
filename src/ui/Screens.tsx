import { loadFossils } from '../game/fossils'
import { getGame, pendingTurn, restart, setGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { resetSim } from '../sim/sim'
import { Icon } from './icons'
import { SoundButton } from './SoundButton'

export function Title() {
  const game = getGame()
  const { layer, growth } = game
  const begun = layer > 0 || growth > 0
  return (
    <main className="screen">
      <SoundButton />
      <h1>Brinefolk</h1>
      <button className="round big" onClick={() => setGame({ mode: pendingTurn(game) ? 'life' : begun ? 'play' : 'edit' })} aria-label={begun ? `Continue in ${LAYERS[layer].name}` : 'Start'} autoFocus>
        <Icon name="play" />
      </button>
      <div className="row">
        {begun && (
          <button className="round" onClick={() => { resetSim(); restart() }} aria-label="New game" title="New game">
            <Icon name="again" />
          </button>
        )}
        {loadFossils().length > 0 && (
          <button className="round" onClick={() => setGame({ mode: 'fossils' })} aria-label="Fossils of your past kinds" title="Your past kinds">
            <Icon name="fossil" />
          </button>
        )}
      </div>
    </main>
  )
}
