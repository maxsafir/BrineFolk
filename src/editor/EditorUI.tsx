import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { GENES, INSIDES, PARTS, SKIN_INFO } from '../creature/catalog'
import { GENE_TYPES, LIMITS, ORGANELLES, PART_TYPES, PATTERNS, RINGS, SKINS, newPartId, type Design, type GeneType, type Paint, type Part, type PartType } from '../creature/design'
import { formName } from '../creature/parts'
import { randomDesign, randomPaint } from '../creature/random'
import { designCost, extraCost, statsOf, type Meters } from '../creature/stats'
import { play } from '../game/audio'
import { boostsOf } from '../game/boosts'
import { energyOf, getGame, has, setGame, useGame, type Game } from '../game/store'
import { TREE, isOpen, priceOf } from '../game/tree'
import { Icon, type IconName } from '../ui/icons'
import { PARTNERS } from '../game/partners'
import { OrganellePic, PartnerPic } from '../ui/Picture'
import { SoundButton } from '../ui/SoundButton'
import {
  changePart, fits, hands, openEditor, placeFor, refuse, remember, removePart, setDesign, setEditor, showOnTree, undo, useEditor, type Tab,
} from './state'
import { designThumb, geneThumb, partThumb, patternThumb, skinThumb } from './thumbs'
import { Tree } from './Tree'

const METERS: [keyof Meters, IconName, string, number][] = [
  ['speed', 'speed', 'Speed', 6],
  ['turn', 'turn', 'Turning', 7.5],
  ['dash', 'dash', 'Dash', 3],
  ['bite', 'bite', 'Bite', 26],
  ['guard', 'guard', 'Armor', 4],
  ['health', 'health', 'Health', 130],
  ['sight', 'sight', 'Sight', 5.5],
  ['heal', 'heal', 'Healing', 6],
]

const TABS: [Tab, IconName, string][] = [
  ['evolve', 'tree', 'Evolve'],
  ['parts', 'parts', 'Parts'],
  ['shape', 'shape', 'Body and skin'],
  ['insides', 'insides', 'Inside the cell'],
  ['paint', 'paint', 'Paint'],
]

const clamp = (value: number, [low, high]: readonly [number, number] | readonly number[]) => Math.min(high, Math.max(low, value))

/** Follows one pointer drag, reporting how far it has moved. */
function drag(event: ReactPointerEvent, onMove: (dx: number, dy: number) => void) {
  event.preventDefault()
  remember()
  const { clientX, clientY } = event
  const move = (e: PointerEvent) => onMove(e.clientX - clientX, e.clientY - clientY)
  const end = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

/** The body's own numbers, with what choices and partners add on top. */
function metersOf(design: Design, game: Game): Meters {
  const stats = statsOf(design)
  const boosts = boostsOf(game)
  return {
    ...stats,
    speed: stats.speed * boosts.speed,
    dash: stats.dash * boosts.dash,
    bite: stats.bite * boosts.bite,
    guard: (1 + stats.guard) / boosts.hurt - 1,
    health: stats.health * boosts.health,
  }
}

function MetersPanel() {
  const game = useGame()
  const { design } = game
  const { preview } = useEditor()
  const now = metersOf(design, game)
  const next = preview ? metersOf(preview, game) : now
  return (
    <ul className="meters">
      {METERS.map(([key, icon, label, most]) => {
        const low = Math.min(1, Math.min(now[key], next[key]) / most)
        const high = Math.min(1, Math.max(now[key], next[key]) / most)
        return (
          <li key={key} title={label} aria-label={`${label} ${Math.round((now[key] / most) * 100)}%`}>
            <Icon name={icon} />
            <span className="bar">
              <i className={next[key] >= now[key] ? 'up' : 'down'} style={{ width: `${high * 100}%` }} />
              <b style={{ width: `${low * 100}%` }} />
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** One short line about whatever the pointer is on. */
function Fact({ name, fact }: { name: string; fact: string }) {
  return <p className="fact"><b>{name}</b> {fact}</p>
}

const withPart = (design: Design, type: PartType): Design => ({
  ...design,
  parts: [...design.parts, { id: -1, type, form: 0, ...placeFor(type), size: 1, spin: 0, genes: [null, null] }],
})

/** The next few branches of the tree, as a way back to it. */
function MoreTile({ kind }: { kind: 'part' | 'inside' | 'skin' }) {
  const { owned } = useGame()
  const next = TREE.find((n) => n.gives.kind === kind && isOpen(n, owned)) ?? TREE.find((n) => n.gives.kind === kind && !owned.includes(n.id))
  if (!next) return null
  return (
    <button className="tile more" onClick={() => showOnTree(next.id)} aria-label="Evolve more" title="Evolve more">
      <Icon name="plus" />
    </button>
  )
}

function Tray() {
  const { design, fresh, owned } = useGame()
  const [over, setOver] = useState<PartType | null>(null)
  const look = (type: PartType | null) => {
    setOver(type)
    setEditor({ preview: type && withPart(design, type) })
  }
  return (
      <div className="tray">
        {over && <Fact {...PARTS[over]} />}
        {PART_TYPES.filter((type) => owned.includes(type)).map((type) => {
          const next = withPart(design, type)
          const cost = extraCost(design, next)
          return (
            <button
              key={type}
              className={`tile${fits(next, design) ? '' : ' dear'}${fresh.includes(type) ? ' fresh' : ''}`}
              aria-label={`${PARTS[type].name}, uses ${cost} energy. ${PARTS[type].fact}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return
                e.currentTarget.releasePointerCapture(e.pointerId)
                look(null)
                hands.grab(type, e.clientX, e.clientY)
              }}
              onClick={(e) => e.detail === 0 && hands.drop(type)}
              onPointerEnter={(e) => e.buttons === 0 && look(type)}
              onPointerLeave={() => look(null)}
            >
              <img src={partThumb(type)} alt="" draggable={false} />
              <small>{cost}</small>
            </button>
          )
        })}
        <MoreTile kind="part" />
      </div>
  )
}

/** Three bodies kept for later: swap between them whenever the water calls for it. */
function Wardrobe() {
  const { wardrobe, design } = useGame()
  const keep = (slot: number) => {
    setGame({ wardrobe: wardrobe.map((old, i) => (i === slot ? design : old)) })
    play('place')
  }
  return (
    <div className="wardrobe" aria-label="Saved bodies">
      {wardrobe.map((saved, i) => (
        <span key={i} className={saved === design ? 'on' : ''}>
          <button
            className={`round${saved && !fits(saved, design) ? ' dear' : ''}`}
            aria-label={saved ? `Wear saved body ${i + 1}` : `Save this body in place ${i + 1}`}
            title={saved ? 'Wear this body' : 'Save this body'}
            onClick={() => {
              if (!saved) return keep(i)
              if (!fits(saved, design)) return refuse()
              remember()
              setDesign(saved)
              setEditor({ selected: null })
              play('gene')
            }}
          >
            {saved ? <img src={designThumb(saved)} alt="" draggable={false} /> : <Icon name="hanger" />}
          </button>
          {saved && saved !== design && (
            <button className="store" aria-label={`Replace saved body ${i + 1} with this one`} title="Save over this one" onClick={() => keep(i)}><Icon name="save" /></button>
          )}
        </span>
      ))}
    </div>
  )
}

const swapPart = (design: Design, next: Part): Design => ({ ...design, parts: design.parts.map((p) => (p.id === next.id ? next : p)) })

/** Two sockets on the chosen part, and the genes that fit them. */
function Sockets({ item }: { item: Part }) {
  const { design, owned, fresh } = useGame()
  const [open, setOpen] = useState<number | null>(null)
  const [over, setOver] = useState<GeneType | null>(null)
  const plugged = (slot: number, gene: GeneType | null): Part => ({ ...item, genes: item.genes.map((g, i) => (i === slot ? gene : g)) })
  const look = (gene: GeneType | null) => {
    setOver(gene)
    setEditor({ preview: gene && open !== null ? swapPart(design, plugged(open, gene)) : null })
  }
  const options = GENE_TYPES.filter((gene) => owned.includes(gene) && GENES[gene].fits.includes(item.type))
  const missing = TREE.find((n) => n.gives.kind === 'gene' && !owned.includes(n.id) && GENES[n.gives.id as GeneType].fits.includes(item.type))
  return (
    <>
      {item.genes.map((gene, slot) => (
        <button
          key={slot}
          className={`socket s${slot}${open === slot ? ' on' : ''}${options.some((g) => fresh.includes(g)) ? ' fresh' : ''}`}
          style={{ '--c': gene ? GENES[gene].color : 'transparent' } as CSSProperties}
          aria-label={gene ? `Gene: ${GENES[gene].name}` : 'Empty gene socket'}
          title={gene ? GENES[gene].name : 'Plug in a gene'}
          aria-expanded={open === slot}
          onClick={() => {
            play('tick')
            setOpen(open === slot ? null : slot)
          }}
        >
          {gene ? <img src={geneThumb(gene)} alt="" draggable={false} /> : <Icon name="plus" />}
        </button>
      ))}
      {open !== null && (
        <div className="genes">
          {options.map((gene) => {
            const next = swapPart(design, plugged(open, gene))
            return (
              <button
                key={gene}
                className={fits(next, design) ? '' : 'dear'}
                style={{ '--c': GENES[gene].color } as CSSProperties}
                aria-label={`${GENES[gene].name}, uses ${GENES[gene].cost} energy. ${GENES[gene].fact}`}
                aria-pressed={item.genes[open] === gene}
                onPointerEnter={() => look(gene)}
                onPointerLeave={() => look(null)}
                onClick={() => {
                  if (!fits(next, design)) return refuse()
                  remember()
                  setDesign(next)
                  play('place')
                  setOpen(null)
                  look(null)
                }}
              >
                <img src={geneThumb(gene)} alt="" draggable={false} />
                <small>{GENES[gene].cost}</small>
              </button>
            )
          })}
          {item.genes[open] && (
            <button aria-label="Take the gene out" title="Take the gene out" onClick={() => { remember(); changePart(item.id, plugged(open, null)); play('remove'); setOpen(null) }}>
              <Icon name="trash" />
            </button>
          )}
          {missing && (
            <button className="more" aria-label="Evolve more genes" title="Evolve more genes" onClick={() => showOnTree(missing.id)}>
              <Icon name="tree" />
            </button>
          )}
          {over && <Fact {...GENES[over]} />}
        </div>
      )}
    </>
  )
}

/** Three grown forms fan out above the chosen part, with grips to size and spin it. */
function PartRing() {
  const { design } = useGame()
  const { selected } = useEditor()
  const item = design.parts.find((p) => p.id === selected)
  if (!item) return null
  const preview = (form: number | null) =>
    setEditor({ preview: form === null ? null : swapPart(design, { ...item, form }) })
  return (
    <div className="pin" data-pin={`part:${item.id}`} data-room key={item.id}>
      <div className="part-ring">
        {[0, 1, 2].map((form) => {
          const next = swapPart(design, { ...item, form })
          const cost = extraCost(design, next)
          return (
            <button
              key={form}
              className={`form f${form}${item.form === form ? ' on' : ''}${fits(next, design) ? '' : ' dear'}`}
              aria-label={`${formName(item.type, form)}, ${cost} more energy`}
              aria-pressed={item.form === form}
              title={formName(item.type, form)}
              onPointerEnter={() => preview(form)}
              onPointerLeave={() => preview(null)}
              onClick={() => {
                if (item.form === form) return
                remember()
                if (changePart(item.id, { form })) play('place')
                else refuse()
              }}
            >
              <img src={partThumb(item.type, form)} alt="" draggable={false} />
              {cost !== 0 && <small>{cost > 0 ? `+${cost}` : cost}</small>}
            </button>
          )
        })}
        <button
          className="grip g0"
          aria-label="Size. Drag, or use the arrow keys"
          title="Drag to resize"
          onPointerDown={(e) => drag(e, (dx, dy) => changePart(item.id, { size: clamp(item.size + (dx - dy) * 0.008, LIMITS.size) }))}
          onKeyDown={(e) => {
            const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]
            if (by) changePart(item.id, { size: clamp(item.size + by, LIMITS.size) })
          }}
        >
          <Icon name="size" />
        </button>
        <button
          className="grip g1"
          aria-label="Spin. Drag, or use the arrow keys"
          title="Drag to spin"
          onPointerDown={(e) => drag(e, (dx, dy) => changePart(item.id, { spin: item.spin + (dx + dy) * 0.02 }))}
          onKeyDown={(e) => {
            const by = { ArrowUp: 0.2, ArrowRight: 0.2, ArrowDown: -0.2, ArrowLeft: -0.2 }[e.key]
            if (by) changePart(item.id, { spin: item.spin + by })
          }}
        >
          <Icon name="spin" />
        </button>
        <button className="grip g2" aria-label="Remove" title="Remove" onClick={() => { remember(); removePart(item.id); play('remove') }}>
          <Icon name="trash" />
        </button>
        <button
          className="grip g3"
          aria-label="Stretch. Drag, or use the arrow keys"
          title="Drag to stretch: longer reaches further, shorter is stronger"
          onPointerDown={(e) => drag(e, (_, dy) => changePart(item.id, { long: clamp((item.long ?? 1) - dy * 0.008, LIMITS.long) }))}
          onKeyDown={(e) => {
            const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]
            if (by) changePart(item.id, { long: clamp((item.long ?? 1) + by, LIMITS.long) })
          }}
        >
          <Icon name="long" />
        </button>
        <button
          className="grip g4"
          aria-label="Copy"
          title="Copy"
          onClick={() => {
            const twin: Part = { ...item, id: newPartId(), genes: [...item.genes], t: clamp(item.t > 0.5 ? item.t - 0.16 : item.t + 0.16, [0, 1]) }
            const next = { ...design, parts: [...design.parts, twin] }
            if (design.parts.length >= LIMITS.parts || !fits(next, design)) return refuse()
            remember()
            setDesign(next)
            setEditor({ selected: twin.id })
            play('place')
          }}
        >
          <Icon name="copy" />
        </button>
        <Sockets item={item} />
      </div>
    </div>
  )
}

/** Four kinds of skin. Each one feels and works differently. */
function Skins() {
  const { design, owned, fresh } = useGame()
  const [over, setOver] = useState<number | null>(null)
  const wear = (skin: number): Design => ({ ...design, body: { ...design.body, skin } })
  const look = (skin: number | null) => {
    setOver(skin)
    setEditor({ preview: skin === null || !owned.includes(SKINS[skin]) ? null : wear(skin) })
  }
  return (
    <div className="skins">
      {over !== null && <Fact {...SKIN_INFO[SKINS[over]]} />}
      {SKINS.map((skin, i) => {
        const mine = owned.includes(skin)
        return (
          <button
            key={skin}
            className={`tile${mine ? (fits(wear(i), design) ? '' : ' dear') : ' locked'}${fresh.includes(skin) ? ' fresh' : ''}${design.body.skin === i ? ' on' : ''}`}
            aria-label={`${SKIN_INFO[skin].name}. ${SKIN_INFO[skin].fact}`}
            aria-pressed={design.body.skin === i}
            onPointerEnter={() => look(i)}
            onPointerLeave={() => look(null)}
            onClick={() => {
              if (!mine) return showOnTree(skin)
              if (!fits(wear(i), design)) return refuse()
              remember()
              setDesign(wear(i))
              play('place')
            }}
          >
            <img src={skinThumb(skin)} alt="" draggable={false} />
            {mine ? <small>{SKIN_INFO[skin].cost}</small> : <Icon name="lock" />}
          </button>
        )
      })}
    </div>
  )
}

/** Three places inside the cell, and the working bodies that can live there. */
function Insides() {
  const { design, owned, fresh, partners } = useGame()
  const { inside: slot } = useEditor()
  const [over, setOver] = useState<(typeof ORGANELLES)[number] | null>(null)
  const filled = (id: Design['insides'][number]): Design => ({ ...design, insides: design.insides.map((old, i) => (i === slot ? id : old)) })
  const look = (id: (typeof ORGANELLES)[number] | null) => {
    setOver(id)
    setEditor({ preview: id && owned.includes(id) ? filled(id) : null })
  }
  const put = (next: Design) => {
    remember()
    setDesign(next)
    play('place')
    const empty = next.insides.indexOf(null)
    if (empty >= 0) setEditor({ inside: empty })
  }
  return (
    <>
      {design.insides.map((id, i) => (
        <button key={i} className={`pin seat${slot === i ? ' on' : ''}`} data-pin={`inside:${i}`} aria-label={id ? INSIDES[id].name : `Empty place ${i + 1}`} aria-pressed={slot === i}
          onClick={() => setEditor({ inside: i })}>
          {id ? <OrganellePic id={id} /> : <Icon name="plus" />}
        </button>
      ))}
      <div className="tray">
        {over && <Fact {...INSIDES[over]} />}
        {ORGANELLES.map((id) => {
          const mine = owned.includes(id)
          const next = filled(id)
          return (
            <button
              key={id}
              className={`tile${mine ? (fits(next, design) ? '' : ' dear') : ' locked'}${fresh.includes(id) ? ' fresh' : ''}`}
              aria-label={`${INSIDES[id].name}. ${INSIDES[id].fact}`}
              onPointerEnter={() => look(id)}
              onPointerLeave={() => look(null)}
              onClick={() => {
                if (!mine) return showOnTree(id)
                if (!fits(next, design)) return refuse()
                put(next)
              }}
            >
              <OrganellePic id={id} />
              {mine ? <small>{INSIDES[id].cost}</small> : <Icon name="lock" />}
            </button>
          )
        })}
        {partners.map((id) => (
          <button key={id} className="tile partner" aria-label={`${PARTNERS[id].name}. ${PARTNERS[id].now}. Let it go`} title={`${PARTNERS[id].name}: ${PARTNERS[id].now}. Click to let it go`}
            onClick={() => { setGame({ partners: partners.filter((p) => p !== id) }); play('remove') }}>
            <PartnerPic id={id} />
          </button>
        ))}
        {design.insides[slot] && (
          <button className="tile more" aria-label="Take it out" title="Take it out" onClick={() => { remember(); setDesign(filled(null)); play('remove') }}>
            <Icon name="trash" />
          </button>
        )}
      </div>
    </>
  )
}

function ShapeGrips() {
  const { design } = useGame()
  const { body } = design
  const set = (change: Partial<typeof body>) => setDesign({ ...getGame().design, body: { ...getGame().design.body, ...change } })
  const bend = (key: 'width' | 'curve', i: number, value: number) =>
    set({ [key]: getGame().design.body[key].map((old, k) => (k === i ? clamp(value, LIMITS[key]) : old)) })
  // Roughly how much body one pixel of dragging covers.
  const unit = 6.55 / window.innerHeight / Math.min(1.25, 3.4 / body.length)
  const keys = (key: 'width' | 'curve', i: number) => (e: ReactKeyboardEvent) => {
    const by = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key]
    if (by) {
      remember()
      bend(key, i, body[key][i] + by)
    }
  }
  return (
    <>
      {Array.from({ length: RINGS }, (_, i) => (
        <div key={i}>
          <button className="pin dot curve" data-pin={`curve:${i}`} aria-label={`Bend ${i + 1}`} title="Drag to bend" onKeyDown={keys('curve', i)}
            onPointerDown={(e) => drag(e, (_, dy) => bend('curve', i, body.curve[i] - dy * unit))} />
          <button className="pin dot width" data-pin={`width:${i}`} aria-label={`Thickness ${i + 1}`} title="Drag to thicken" onKeyDown={keys('width', i)}
            onPointerDown={(e) => drag(e, (_, dy) => bend('width', i, body.width[i] - dy * unit))} />
        </div>
      ))}
      <button className="pin dot length" data-pin="length:0" aria-label="Length" title="Drag to stretch"
        onKeyDown={(e) => {
          const by = { ArrowRight: 0.1, ArrowLeft: -0.1 }[e.key]
          if (by) set({ length: clamp(body.length + by, LIMITS.length) })
        }}
        onPointerDown={(e) => drag(e, (dx) => set({ length: clamp(body.length + dx * unit * 2, LIMITS.length) }))} />
      <div className="shape-bar">
        <label className="slider" title="Side to side">
          <Icon name="flat" />
          <input type="range" aria-label="Side to side width" min={LIMITS.flat[0]} max={LIMITS.flat[1]} step={0.01} value={body.flat}
            onPointerDown={remember} onChange={(e) => set({ flat: Number(e.target.value) })} />
        </label>
        <Skins />
      </div>
    </>
  )
}

const SWATCHES = [
  '#ff5d5d', '#ff8a5c', '#ffb02e', '#ffe14d', '#c5f277', '#5fd08a', '#2f9e7a', '#6ad5ff', '#6a7bff', '#8e5bff', '#c77dff', '#ff7ac6',
  '#d1495b', '#8d3b72', '#3c1a5b', '#2b2d6e', '#1f4f46', '#7a4a2b', '#f4e3cf', '#fffbe6',
]

const COATS = [
  ['base', 'Skin'], ['second', 'Markings'], ['belly', 'Belly'], ['trim', 'Parts'], ['glow', 'Glow'],
] as const
type Coat = (typeof COATS)[number][0]

function PaintSlider({ icon, label, name }: { icon: IconName; label: string; name: 'scale' | 'strength' | 'clear' }) {
  const { design } = useGame()
  return (
    <label className="slider" title={label}>
      <Icon name={icon} />
      <input type="range" aria-label={label} min={0} max={1} step={0.01} value={design.paint[name]} onPointerDown={remember}
        onChange={(e) => setDesign({ ...getGame().design, paint: { ...getGame().design.paint, [name]: Number(e.target.value) } })} />
    </label>
  )
}

function PaintPanel() {
  const { design } = useGame()
  const { selected } = useEditor()
  const { paint } = design
  const [coat, setCoat] = useState<Coat>('base')
  const item = design.parts.find((p) => p.id === selected)
  const current = item ? (item.tint ?? paint.trim) : paint[coat]
  const color = (value: string) => {
    if (item) changePart(item.id, { tint: value })
    else setDesign({ ...getGame().design, paint: { ...getGame().design.paint, [coat]: value } })
  }
  const { base, second, belly, trim, glow, clear } = paint
  const thumbs = useMemo(
    () => PATTERNS.map((_, pattern) => patternThumb({ base, second, belly, trim, glow, pattern, scale: 0.35, strength: 1, clear } satisfies Paint)),
    [base, second, belly, trim, glow, clear],
  )
  return (
    <>
      {item && <div className="pin target" data-pin={`part:${item.id}`} />}
      <div className="paint">
        <div className="slots">
          {COATS.map(([key, label]) => (
            <label key={key} className={!item && coat === key ? 'slot on' : 'slot'} style={{ '--c': paint[key] } as CSSProperties} title={label}>
              <input type="radio" name="coat" checked={!item && coat === key} onChange={() => setCoat(key)} onClick={() => { setCoat(key); setEditor({ selected: null }) }} aria-label={label} />
            </label>
          ))}
          {item && (
            <button className="slot on picked" style={{ '--c': current } as CSSProperties} title="Use the shared part color again" aria-label="Use the shared part color again"
              onClick={() => { remember(); changePart(item.id, { tint: undefined }) }}>
              <img src={partThumb(item.type, item.form)} alt="" draggable={false} />
            </button>
          )}
        </div>
        <div className="swatches">
          {SWATCHES.map((value) => (
            <button key={value} style={{ background: value }} aria-label={value} aria-pressed={current === value} onClick={() => { remember(); color(value); play('tick') }} />
          ))}
          <input type="color" aria-label="Any color" title="Any color" value={current} onPointerDown={remember} onChange={(e) => color(e.target.value)} />
        </div>
        <div className="patterns">
          {thumbs.map((url, i) => (
            <button key={PATTERNS[i]} className={paint.pattern === i ? 'on' : ''} aria-label={PATTERNS[i]} aria-pressed={paint.pattern === i} title={PATTERNS[i]}
              onClick={() => { remember(); setDesign({ ...design, paint: { ...paint, pattern: i } }); play('tick') }}>
              <img src={url} alt="" draggable={false} />
            </button>
          ))}
        </div>
        <div className="sliders">
          <PaintSlider name="scale" icon="size" label="Pattern size" />
          <PaintSlider name="strength" icon="paint" label="Pattern strength" />
          <PaintSlider name="clear" icon="insides" label="See-through skin" />
        </div>
      </div>
    </>
  )
}

export function EditorUI() {
  const game = useGame()
  const { design, dna, owned } = game
  const { tab, canUndo, refused, preview } = useEditor()
  const energy = energyOf(game)
  const used = designCost(design)
  const next = preview ? designCost(preview) : used
  const canEvolve = TREE.some((n) => isOpen(n, owned) && priceOf(n, owned) <= dna)
  const noMouth = statsOf(design).mouths.length === 0

  const leave = () => {
    if (noMouth) return refuse()
    play('gene')
    setGame({ mode: 'play', fresh: [] })
  }

  useEffect(openEditor, [])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditor({ selected: null })
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  /** Random, but only from what the player has evolved and can feed. */
  const surprise = () => {
    if (tab === 'paint') {
      remember()
      setDesign({ ...design, paint: randomPaint(Math.random) })
      return
    }
    for (let tries = 0; tries < 80; tries++) {
      const wild = randomDesign(Math.random, {
        habit: has('snapper') && Math.random() < 0.6 ? 'hunter' : 'grazer',
        tier: Math.floor(Math.random() * 5),
        richness: 1 - tries / 90,
        allowed: has,
      })
      const next: Design =
        tab === 'shape' ? { ...design, body: { ...wild.body, skin: design.body.skin } }
        : tab === 'insides' ? { ...design, insides: wild.insides }
        : { ...design, parts: wild.parts }
      if (designCost(next) > energy) continue
      remember()
      setDesign(next)
      setEditor({ selected: null })
      play('place')
      return
    }
    refuse()
  }

  return (
    <div className="editor">
      <nav className="tabs">
        {TABS.map(([id, icon, label]) => (
          <button key={id} className={`round${tab === id ? ' on' : ''}${id === 'evolve' && canEvolve ? ' ready' : ''}`} aria-label={label} aria-pressed={tab === id} title={label} onClick={() => setEditor({ tab: id, selected: null, preview: null })}>
            <Icon name={icon} />
          </button>
        ))}
      </nav>

      <div className="purse" key={refused} data-shake={refused > 0}>
        <span className="dna" title="DNA to evolve with" aria-label={`${Math.floor(dna)} DNA`}><Icon name="dna" /> {Math.floor(dna)}</span>
        <span className={next > energy ? 'energy over' : 'energy'} title="Energy your body uses" aria-label={`${used} of ${energy} energy used`}>
          <Icon name="energy" />
          <span className="bar">
            <i className={next > used ? 'down' : 'up'} style={{ width: `${Math.min(1, Math.max(next, used) / energy) * 100}%` }} />
            <b style={{ width: `${Math.min(1, Math.min(next, used) / energy) * 100}%` }} />
          </span>
          {next}<small>/{energy}</small>
        </span>
      </div>

      {tab === 'evolve' ? <Tree /> : tab !== 'paint' && <MetersPanel />}

      <SoundButton />

      {tab !== 'evolve' && <div className="tools">
        <button className="round" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo"><Icon name="undo" /></button>
        <button className="round" onClick={surprise} aria-label="Surprise me" title="Surprise me"><Icon name="dice" /></button>
      </div>}

      {tab === 'parts' && <><PartRing /><Tray /></>}
      {tab === 'shape' && <ShapeGrips />}
      {tab === 'insides' && <Insides />}
      {(tab === 'parts' || tab === 'shape') && <Wardrobe />}
      {tab === 'paint' && <PaintPanel />}

      <button className="round big done" onClick={leave} aria-disabled={noMouth} aria-label={noMouth ? 'Add a mouth first' : 'Swim'} title={noMouth ? 'Add a mouth first' : 'Swim'}>
        <Icon name={noMouth ? 'bite' : 'check'} />
      </button>
    </div>
  )
}
