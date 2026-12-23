import { startAudio } from '../game/audio'
import { getGame, restart, setGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { resetSim } from '../sim/sim'
import { Icon } from './icons'

export function Title() {
  const { layer, growth } = getGame()
  const begun = layer > 0 || growth > 0
  const begin = () => {
    startAudio()
    setGame({ mode: begun ? 'play' : 'edit' })
  }
  return (
    <main className="screen">
      <h1>Brinefolk</h1>
      <button className="round big" onClick={begin} aria-label={begun ? `Continue in ${LAYERS[layer].name}` : 'Start'} autoFocus>
        <Icon name="play" />
      </button>
      {begun && (
        <button className="round" onClick={() => { startAudio(); resetSim(); restart() }} aria-label="New game" title="New game">
          <Icon name="again" />
        </button>
      )}
    </main>
  )
}

export function End() {
  return (
    <main className="screen">
      <h1 className="small">You reached the light</h1>
      <p>The microbial age is yours. The next age is not built yet.</p>
      <div className="row">
        <button className="round big" onClick={() => setGame({ mode: 'play', growth: 0 })} aria-label="Keep swimming" title="Keep swimming">
          <Icon name="play" />
        </button>
        <button className="round" onClick={() => { resetSim(); restart() }} aria-label="New game" title="New game">
          <Icon name="again" />
        </button>
      </div>
    </main>
  )
}
