import { useEffect, useRef, useState } from 'react'
import { startAudio } from '../game/audio'
import { setGame, useGame } from '../game/store'
import { partThumb } from '../editor/thumbs'
import { LAYERS } from '../sim/layers'
import { getSim } from '../sim/sim'
import { Icon } from './icons'

const RING = 2 * Math.PI * 20

export function Hud() {
  const { layer, growth, dna, fresh, muted, design } = useGame()
  const health = useRef<SVGCircleElement>(null)
  const dash = useRef<SVGCircleElement>(null)
  const dark = useRef<HTMLDivElement>(null)
  const [moved, setMoved] = useState(false)

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const { player, dashReady } = getSim()
      const left = Math.max(0, player.health / getSim().maxHealth(player))
      health.current?.setAttribute('stroke-dashoffset', String(RING * (1 - left)))
      health.current?.setAttribute('stroke', left < 0.35 ? '#ff5a5f' : '#c5f277')
      dash.current?.setAttribute('stroke-dashoffset', String(RING * 0.78 * (1 - dashReady)))
      // Eyes and glow push the dark back.
      const reach = 24 + player.stats.sight * 9
      dark.current?.style.setProperty('background', `radial-gradient(circle at center, transparent ${reach}vh, ${LAYERS[layer].low} ${reach * 2.3}vh)`)
      dark.current?.style.setProperty('opacity', String(LAYERS[layer].dark))
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [layer, design])

  useEffect(() => {
    const seen = () => {
      startAudio()
      setTimeout(() => setMoved(true), 6000)
    }
    window.addEventListener('pointerdown', seen, { once: true })
    window.addEventListener('keydown', seen, { once: true })
    return () => {
      window.removeEventListener('pointerdown', seen)
      window.removeEventListener('keydown', seen)
    }
  }, [])

  return (
    <div className="hud">
      <div className="dark" ref={dark} />

      <ol className="climb" aria-label={`Layer ${layer + 1} of ${LAYERS.length}`}>
        {LAYERS.map((water, i) => (
          <li key={water.name} className={i === layer ? 'here' : i < layer ? 'past' : ''} title={i <= layer ? water.name : undefined}>
            <span
              style={{
                background: `linear-gradient(${water.high}, ${water.mid} 55%, ${water.low})`,
                clipPath: `inset(${i < layer ? 0 : i > layer ? 100 : 100 - (growth / water.need) * 100}% 0 0 0)`,
              }}
            />
          </li>
        ))}
      </ol>

      <div className="dna" aria-label={`${dna} DNA`}>
        <Icon name="dna" /> {dna}
      </div>

      <button className="corner round" onClick={() => setGame({ muted: !muted })} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
        <Icon name={muted ? 'mute' : 'sound'} />
      </button>

      <h2 className="layer-name" key={layer}>{LAYERS[layer].name}</h2>

      {!moved && layer === 0 && (
        <p className="tip">Move the mouse to swim. Click to dash.</p>
      )}

      <button className={fresh.length ? 'evolve fresh' : 'evolve'} onClick={() => setGame({ mode: 'edit' })} aria-label="Change your creature" title="Change your creature (E)">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="20" className="track" />
          <circle ref={health} cx="24" cy="24" r="20" strokeDasharray={RING} />
          <circle ref={dash} cx="24" cy="24" r="15.6" className="dash" strokeDasharray={RING * 0.78} />
        </svg>
        {fresh.length ? <img src={partThumb(fresh[0], 0)} alt="New part" /> : <Icon name="dna" />}
      </button>
    </div>
  )
}
