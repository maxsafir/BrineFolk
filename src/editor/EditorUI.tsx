import { useEffect, useMemo, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { LIMITS, PART_TYPES, PATTERNS, RINGS, type Paint, type PartType } from '../creature/design'
import { formName } from '../creature/parts'
import { randomDesign, randomPaint } from '../creature/random'
import { PARTS, costOf, designCost, statsOf, type Meters } from '../creature/stats'
import { play } from '../game/audio'
import { setGame, useGame, getGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { Icon, type IconName } from '../ui/icons'
import {
  canAfford, changePart, freeDna, hands, openEditor, refuse, remember, removePart, setDesign, setEditor, undo, useEditor, type Tab,
} from './state'
import { partThumb, patternThumb } from './thumbs'

const METERS: [keyof Meters, IconName, string, number][] = [
  ['speed', 'speed', 'Speed', 5.5],
  ['turn', 'turn', 'Turning', 6],
  ['bite', 'bite', 'Bite', 26],
  ['guard', 'guard', 'Armor', 3],
  ['sight', 'sight', 'Sight', 5],
  ['heal', 'heal', 'Healing', 6],
]

const TABS: [Tab, IconName, string][] = [
  ['parts', 'parts', 'Parts'],
  ['shape', 'shape', 'Body shape'],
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

function MetersPanel() {
  const { design } = useGame()
  const { preview } = useEditor()
  const now = statsOf(design)
  const next = preview ? statsOf(preview) : now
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

function Tray() {
  const { design, unlocked, fresh, dna } = useGame()
  const spare = dna - designCost(design)
  const preview = (type: PartType | null) => {
    if (!type) return setEditor({ preview: null })
    const [t, a] = { rasp: [1, 0], snapper: [1, 0], siphon: [1, 0], whip: [0, 0], eye: [0.76, 0.9] }[type as string] ?? [0.5, 0]
    setEditor({ preview: { ...design, parts: [...design.parts, { id: -1, type, form: 0, t, a, size: 1, spin: 0 }] } })
  }
  return (
    <div className="tray">
      {PART_TYPES.map((type, i) => {
        const open = unlocked.includes(type)
        const cost = costOf({ type, form: 0, size: 1 })
        const { name, layer } = PARTS[type]
        return (
          <button
            key={type}
            className={['tile', i % 3 === 0 && i ? 'gap' : '', open ? '' : 'locked', open && cost > spare ? 'dear' : '', fresh.includes(type) ? 'fresh' : ''].join(' ')}
            aria-label={open ? `${name}, ${cost} DNA` : `Locked. Found in ${LAYERS[layer].name}`}
            title={open ? name : LAYERS[layer].name}
            aria-disabled={!open}
            onPointerDown={(e) => {
              if (!open || e.button !== 0) return
              e.currentTarget.releasePointerCapture(e.pointerId)
              hands.grab(type, e.clientX, e.clientY)
            }}
            onClick={(e) => open && e.detail === 0 && hands.drop(type)}
            onPointerEnter={() => open && preview(type)}
            onPointerLeave={() => preview(null)}
          >
            <img src={partThumb(type, 0)} alt="" draggable={false} />
            {open ? <small>{cost}</small> : <i className="gem" style={{ background: `linear-gradient(${LAYERS[layer].high}, ${LAYERS[layer].mid})` }} />}
          </button>
        )
      })}
    </div>
  )
}

/** Three grown forms fan out above the chosen part, with grips to size and spin it. */
function PartRing() {
  const { design } = useGame()
  const { selected } = useEditor()
  const item = design.parts.find((p) => p.id === selected)
  if (!item) return null
  const preview = (form: number | null) =>
    setEditor({ preview: form === null ? null : { ...design, parts: design.parts.map((p) => (p.id === item.id ? { ...p, form } : p)) } })
  return (
    <div className="pin" data-pin={`part:${item.id}`} key={item.id}>
      <div className="part-ring">
        {[0, 1, 2].map((form) => {
          const next = { ...item, form }
          return (
            <button
              key={form}
              className={`form f${form}${item.form === form ? ' on' : ''}${canAfford(next, item) ? '' : ' dear'}`}
              aria-label={`${formName(item.type, form)}, ${costOf(next)} DNA`}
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
              <small>{costOf(next)}</small>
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
      </div>
    </div>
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
  const keys = (key: 'width' | 'curve', i: number) => (e: React.KeyboardEvent) => {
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
      <label className="slider side" title="Side to side">
        <Icon name="flat" />
        <input type="range" aria-label="Side to side width" min={LIMITS.flat[0]} max={LIMITS.flat[1]} step={0.01} value={body.flat}
          onPointerDown={remember} onChange={(e) => set({ flat: Number(e.target.value) })} />
      </label>
    </>
  )
}

const SWATCHES = [
  '#ff5d5d', '#ff8a5c', '#ffb02e', '#ffe14d', '#c5f277', '#5fd08a', '#2f9e7a', '#6ad5ff', '#6a7bff', '#8e5bff', '#c77dff', '#ff7ac6',
  '#d1495b', '#8d3b72', '#3c1a5b', '#2b2d6e', '#1f4f46', '#7a4a2b', '#f4e3cf', '#fffbe6',
]

function PaintPanel() {
  const { design } = useGame()
  const { paint } = design
  const [slot, setSlot] = useState<'base' | 'second' | 'glow'>('base')
  const set = (change: Partial<Paint>) => setDesign({ ...getGame().design, paint: { ...getGame().design.paint, ...change } })
  const change = (next: Partial<Paint>) => {
    remember()
    set(next)
    play('tick')
  }
  const { base, second, glow } = paint
  const thumbs = useMemo(() => PATTERNS.map((_, pattern) => patternThumb({ base, second, glow, pattern, scale: 0.35 })), [base, second, glow])
  return (
    <div className="paint">
      <div className="slots">
        {(['base', 'second', 'glow'] as const).map((key, i) => (
          <label key={key} className={slot === key ? 'slot on' : 'slot'} style={{ '--c': paint[key], '--s': `${64 - i * 9}px` } as CSSProperties} title={['Skin', 'Markings and parts', 'Glow'][i]}>
            <input type="radio" name="slot" checked={slot === key} onChange={() => setSlot(key)} aria-label={['Skin', 'Markings and parts', 'Glow'][i]} />
          </label>
        ))}
      </div>
      <div className="swatches">
        {SWATCHES.map((color) => (
          <button key={color} style={{ background: color }} aria-label={color} aria-pressed={paint[slot] === color} onClick={() => change({ [slot]: color })} />
        ))}
        <input type="color" aria-label="Any color" title="Any color" value={paint[slot]} onPointerDown={remember} onChange={(e) => set({ [slot]: e.target.value })} />
      </div>
      <div className="patterns">
        {thumbs.map((url, i) => (
          <button key={PATTERNS[i]} className={paint.pattern === i ? 'on' : ''} aria-label={PATTERNS[i]} aria-pressed={paint.pattern === i} title={PATTERNS[i]} onClick={() => change({ pattern: i })}>
            <img src={url} alt="" draggable={false} />
          </button>
        ))}
      </div>
      <label className="slider" title="Pattern size">
        <Icon name="size" />
        <input type="range" aria-label="Pattern size" min={0} max={1} step={0.01} value={paint.scale} onPointerDown={remember} onChange={(e) => set({ scale: Number(e.target.value) })} />
      </label>
    </div>
  )
}

export function EditorUI() {
  const { design, dna } = useGame()
  const { tab, canUndo, refused } = useEditor()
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

  const surprise = () => {
    remember()
    if (tab === 'paint') return setDesign({ ...design, paint: randomPaint(Math.random) })
    const wild = randomDesign(Math.random, 'grazer', 0)
    setDesign(tab === 'shape' ? { ...design, body: wild.body } : { ...design, parts: affordable() })
    setEditor({ selected: null })
  }

  /** A random set of parts the player owns and can pay for. */
  const affordable = () => {
    const { unlocked } = getGame()
    for (let tries = 0; tries < 60; tries++) {
      const wild = randomDesign(Math.random, Math.random() < 0.5 ? 'hunter' : 'grazer', 0.9)
      const parts = wild.parts.filter((p) => unlocked.includes(p.type))
      if (parts.some((p) => ['rasp', 'snapper', 'siphon'].includes(p.type)) && parts.reduce((sum, p) => sum + costOf(p), 0) <= dna) return parts
    }
    return design.parts
  }

  return (
    <div className="editor">
      <nav className="tabs">
        {TABS.map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'round on' : 'round'} aria-label={label} aria-pressed={tab === id} title={label} onClick={() => setEditor({ tab: id, selected: null, preview: null })}>
            <Icon name={icon} />
          </button>
        ))}
      </nav>

      <div className="dna" key={refused} data-shake={refused > 0} aria-label={`${freeDna(design)} DNA to spend`}>
        <Icon name="dna" /> {freeDna(design)}
      </div>

      <MetersPanel />

      <div className="tools">
        <button className="round" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo"><Icon name="undo" /></button>
        <button className="round" onClick={surprise} aria-label="Surprise me" title="Surprise me"><Icon name="dice" /></button>
      </div>

      {tab === 'parts' && <><PartRing /><Tray /></>}
      {tab === 'shape' && <ShapeGrips />}
      {tab === 'paint' && <PaintPanel />}

      <button className="round big done" onClick={leave} aria-disabled={noMouth} aria-label={noMouth ? 'Add a mouth first' : 'Swim'} title={noMouth ? 'Add a mouth first' : 'Swim'}>
        <Icon name={noMouth ? 'bite' : 'check'} />
      </button>
    </div>
  )
}
