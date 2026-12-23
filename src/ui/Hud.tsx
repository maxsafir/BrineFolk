import { useEffect, useRef, useState } from 'react'
import { statsOf } from '../creature/stats'
import { speciesThumb } from '../editor/thumbs'
import { useNews, type News } from '../game/news'
import { hasTrait, setGame, useGame } from '../game/store'
import { TREE, describe, isOpen, nodeById, priceOf } from '../game/tree'
import { LAYERS, SPECIES, micronsAt } from '../sim/layers'
import { getSim } from '../sim/sim'
import { Icon, type IconName } from './icons'
import { BranchPicture } from './Picture'
import { SoundButton } from './SoundButton'

const RING = 2 * Math.PI * 20
/** A round number of micrometers for the scale bar in each layer. */
const RULER = [10, 25, 50, 100, 250]
/** How many world units fit between the top and bottom of the screen. */
const VIEW = 2 * 13.5 * Math.tan((20 / 180) * Math.PI)

const NEWS: Record<News['kind'], [IconName, string]> = {
  mutation: ['dice', 'Mutation'],
  gene: ['dna', 'Gene absorbed'],
  species: ['log', 'Studied'],
  giant: ['rival', 'Giant nearby'],
}

/** Picture notes that slide in and leave again by themselves. */
function Notes() {
  const news = useNews()
  return (
    <ul className="news" aria-live="polite">
      {news.map(({ key, kind, id }) => {
        const [icon, label] = NEWS[kind]
        const branch = nodeById(id)
        return (
          <li key={key} className={kind}>
            {branch ? <BranchPicture id={id} /> : <img className="picture" src={speciesThumb(Number(id), SPECIES[Number(id)].design)} alt="" />}
            <span><Icon name={icon} /> {label}{branch && <b>{describe(branch.gives).name}</b>}</span>
            {kind === 'species' && <b className="plus"><Icon name="dna" />3</b>}
          </li>
        )
      })}
    </ul>
  )
}

export function Hud() {
  const { layer, growth, dna, fresh, owned, studied, design } = useGame()
  const health = useRef<SVGCircleElement>(null)
  const dash = useRef<SVGCircleElement>(null)
  const dark = useRef<HTMLDivElement>(null)
  const puff = useRef<HTMLButtonElement>(null)
  const pointers = useRef<(HTMLElement | null)[]>([])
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
      puff.current?.style.setProperty('--full', `${getSim().cloudReady * 100}%`)
      if (hasTrait('scent')) {
        const { plants, meat } = player.stats.mouths.reduce((all, m) => ({ plants: all.plants || m.plants, meat: all.meat || m.meat }), { plants: false, meat: false })
        const far = getSim().food
          .filter((f) => (f.kind === 'plant' ? plants : meat))
          .map((f) => ({ x: f.x - player.x, y: f.y - player.y, d: Math.hypot(f.x - player.x, f.y - player.y) }))
          .filter(({ d }) => d > 3.5)
          .sort((a, b) => a.d - b.d)
        pointers.current.forEach((element, i) => {
          const at = far[i]
          if (!element || !at) return element?.style.setProperty('opacity', '0')
          element.style.opacity = '0.85'
          element.style.transform = `rotate(${Math.atan2(-at.y, at.x)}rad) translate(20vh)`
        })
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [layer, design])

  useEffect(() => {
    const seen = () => {
      setTimeout(() => setMoved(true), 6000)
    }
    window.addEventListener('pointerdown', seen, { once: true })
    window.addEventListener('keydown', seen, { once: true })
    return () => {
      window.removeEventListener('pointerdown', seen)
      window.removeEventListener('keydown', seen)
    }
  }, [])

  const ready = TREE.some((n) => isOpen(n, owned) && priceOf(n, owned) <= dna)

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

      <div className="purse">
        <span className="dna" aria-label={`${Math.floor(dna)} DNA`}><Icon name="dna" /> {Math.floor(dna)}</span>
      </div>

      <SoundButton />
      <button className="round book" onClick={() => setGame({ mode: 'log' })} aria-label={`Species log, ${studied.length} studied`} title="Species log">
        <Icon name="log" />
      </button>

      <Notes />

      {owned.includes('scent') && [0, 1].map((i) => (
        <i key={i} className="pointer" ref={(element) => { pointers.current[i] = element }}><Icon name="play" /></i>
      ))}

      <div className="ruler" style={{ width: `${((RULER[layer] / micronsAt(layer)) / VIEW) * 100}vh` }}>{RULER[layer]} µm</div>

      {statsOf(design).cloud && (
        <button className="round puff" ref={puff} onClick={(e) => { getSim().puff(); e.currentTarget.blur() }} aria-label="Poison cloud" title="Poison cloud (Q)">
          <Icon name="cloud" />
        </button>
      )}

      <h2 className="layer-name" key={layer}>{LAYERS[layer].name}<small>{LAYERS[layer].hint}</small></h2>

      {!moved && layer === 0 && (
        <p className="tip">Move the mouse to swim. Click to dash.</p>
      )}

      <button className={fresh.length || ready ? 'evolve fresh' : 'evolve'} onClick={() => setGame({ mode: 'edit' })} aria-label="Change your creature" title="Change your creature (E)">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="20" className="track" />
          <circle ref={health} cx="24" cy="24" r="20" strokeDasharray={RING} />
          <circle ref={dash} cx="24" cy="24" r="15.6" className="dash" strokeDasharray={RING * 0.78} />
        </svg>
        {fresh.length ? <BranchPicture id={fresh[0]} /> : <Icon name="tree" />}
      </button>
    </div>
  )
}
