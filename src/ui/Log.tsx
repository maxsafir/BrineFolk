import { useState, type ReactNode } from 'react'
import { PARTS } from '../creature/catalog'
import { statsOf } from '../creature/stats'
import { partThumb, speciesPlate, speciesThumb } from '../editor/thumbs'
import { setGame, useGame } from '../game/store'
import { LAYERS, SPECIES, micronsAt, speciesIn } from '../sim/layers'
import { Icon } from './icons'

/** Two digits are plenty for a size measured under a microscope. */
export function sizeLabel(microns: number) {
  const step = 10 ** Math.floor(Math.log10(microns) - 1)
  const rounded = Math.round(microns / step) * step
  return rounded >= 1000 ? `${(rounded / 1000).toFixed(1)} mm` : `${Math.round(rounded)} µm`
}

const marks = (value: number): ReactNode => <span className="marks">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= value ? 'on' : ''} />)}</span>

/** One species up close: its drawing, what it carries, how it fights and where it lives. */
function Page({ index }: { index: number }) {
  const { friends } = useGame()
  const { name, note, design, size, habit } = SPECIES[index]
  const stats = statsOf(design)
  const kinds = [...new Map(design.parts.map((p) => [p.type, p])).values()]
  return (
    <section className="page" aria-live="polite">
      <h2>{name}</h2>
      <p>{note}</p>
      <img className="plate" src={speciesPlate(index, design)} alt={`A drawing of ${name}`} />
      <div className="measure"><i />{sizeLabel(micronsAt(0, size * design.body.length))}</div>
      <ul className="carries">
        {kinds.map((p) => <li key={p.type} title={PARTS[p.type].name}><img src={partThumb(p.type, p.form)} alt={PARTS[p.type].name} /></li>)}
      </ul>
      <dl>
        <dt title="Food"><Icon name={habit === 'hunter' ? 'bite' : 'plant'} /></dt>
        <dd>{habit === 'hunter' ? 'Hunter' : 'Plant eater'}{friends.includes(index) && <b className="pal"><Icon name="friend" /> Friend</b>}</dd>
        <dt title="Bite"><Icon name="rival" /></dt>
        <dd>{marks(habit === 'hunter' ? Math.max(1, Math.round(stats.bite / 4)) : Math.round(stats.sting / 4))}</dd>
        <dt title="Armor"><Icon name="guard" /></dt>
        <dd>{marks(Math.round(stats.guard * 4))}</dd>
        <dt title="Speed"><Icon name="speed" /></dt>
        <dd>{marks(Math.round(stats.speed / 1.3))}</dd>
        <dt title="Lives in"><Icon name="life" /></dt>
        <dd className="homes">{LAYERS.map((layer, i) => <i key={layer.name} title={layer.name} className={speciesIn(i).some((s) => s.index === index) ? 'lives' : ''} style={{ background: layer.mid }} />)}</dd>
      </dl>
    </section>
  )
}

/** The field book. Every species in the water has a place, and unknown ones stay in shadow. */
export function Log() {
  const { studied, friends } = useGame()
  const [open, setOpen] = useState(studied.at(-1))
  return (
    <main className="log field">
      <header>
        <Icon name="log" />
        <h1>{studied.length}<small>/{SPECIES.length}</small></h1>
        <button className="round" onClick={() => setGame({ mode: 'play' })} aria-label="Back to the water" title="Back to the water" autoFocus>
          <Icon name="close" />
        </button>
      </header>
      {open === undefined ? <section className="page empty"><Icon name="sight" /><p>Stay close to a creature to draw it</p></section> : <Page index={open} />}
      <ul className="shelf">
        {SPECIES.map(({ index, name, design, tier }) => {
          const known = studied.includes(index)
          return (
            <li key={index}>
              <button disabled={!known} className={`${known ? '' : 'unknown'} ${open === index ? 'on' : ''}`} onClick={() => setOpen(index)} aria-label={known ? name : 'Not studied yet'} style={{ background: `color-mix(in srgb, ${LAYERS[tier].mid} ${known ? 45 : 18}%, #f4e6c3)` }}>
                <img src={speciesThumb(index, design)} alt="" />
                {friends.includes(index) && <i className="mate"><Icon name="friend" /></i>}
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
