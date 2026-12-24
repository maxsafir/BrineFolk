import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { statsOf } from '../creature/stats'
import { designThumb, speciesThumb } from '../editor/thumbs'
import { useNews, type News } from '../game/news'
import { DEEDS, DEEDS_NEEDED, getGame, hasTrait, setGame, useGame, type Deed } from '../game/store'
import { TREE, describe, isOpen, nodeById, priceOf } from '../game/tree'
import { LAYERS, SPECIES, SPURTS, deedGoal, eliteOf, micronsAt, outgrownAt } from '../sim/layers'
import { GIANTS } from '../sim/giants'
import { CAMERA, getSim } from '../sim/sim'
import { TIDES, guestColor, type TideKind } from '../sim/tides'
import { Icon, type IconName } from './icons'
import { DEED_ICONS } from './Life'
import { BranchPicture } from './Picture'
import { SoundButton } from './SoundButton'

const RING = 2 * Math.PI * 20
/** A round number of micrometers for the scale bar in each layer. */
const RULER = [10, 25, 50, 100, 250]
/** How many world units fit between the top and bottom of the screen. */
const VIEW = 2 * CAMERA * Math.tan((20 / 180) * Math.PI)

const NEWS: Record<News['kind'], [IconName, string]> = {
  mutation: ['dice', 'Mutation'],
  gene: ['dna', 'Gene absorbed'],
  species: ['log', 'Studied'],
  giant: ['rival', 'Giant nearby'],
  deed: ['check', 'Layer goal done'],
  friend: ['friend', 'New friend'],
  foe: ['bite', 'No longer a friend'],
  bigger: ['bulk', 'You grew'],
  feast: ['bite', 'Feast'],
}

/** Picture notes that slide in and leave again by themselves. */
function Notes() {
  const news = useNews()
  return (
    <ul className="news" aria-live="polite">
      {news.map(({ key, kind, id }) => {
        const [icon, label] = NEWS[kind]
        const branch = nodeById(id)
        if (kind === 'deed') return <li key={key} className="deed"><span className="picture"><Icon name={DEED_ICONS[id]} /></span><span>{label}</span><b className="plus"><Icon name="dna" />{6 + getGame().layer * 2}</b></li>
        if (kind === 'feast') return <li key={key} className="feast"><span><b>Feast!</b></span><b className="plus"><Icon name="dna" />x2</b></li>
        if (kind === 'bigger') {
          const now = id ? id.split(',').map(Number) : []
          return (
            <li key={key} className="bigger">
              {now.map((i) => <img key={i} className="picture" src={speciesThumb(i, SPECIES[i].design)} alt="" />)}
              <span><Icon name={icon} /> {label}<b>{now.length ? `Bigger than ${now.map((i) => SPECIES[i].name).join(' and ')}` : 'Bigger than before'}</b></span>
            </li>
          )
        }
        return (
          <li key={key} className={kind}>
            {branch ? <BranchPicture id={id} /> : <img className="picture" src={speciesThumb(Number(id), SPECIES[Number(id)].design)} alt="" />}
            <span><Icon name={icon} /> {label}{<b>{branch ? describe(branch.gives).name : kind === 'giant' ? GIANTS[getGame().layer].name : SPECIES[Number(id)].name}</b>}{kind === 'giant' && GIANTS[getGame().layer].hint}</span>
            {kind === 'friend' && <b className="plus"><Icon name="dna" />5</b>}
            {kind === 'species' && <b className="plus"><Icon name="dna" />3</b>}
          </li>
        )
      })}
    </ul>
  )
}

const DEED_RING = 2 * Math.PI * 21
const WONDER_ICONS: IconName[] = ['vent', 'spark', 'current', 'memory', 'beam']
const TIDE_ICONS: Record<TideKind, IconName> = { bloom: 'plant', snow: 'snow', hunt: 'rival', shadow: 'skull', calm: 'current' }

/** The three goals of this layer. Two of them, and a full meter, open the way up. */
function Deeds() {
  const { deeds, layer, growth } = useGame()
  const labels: Record<Deed, string> = {
    study: `Stay close to ${deedGoal(layer, 'study')} new species to study them`,
    giant: 'Beat the giant',
    wonder: LAYERS[layer].deed.label,
  }
  const done = DEEDS.filter((deed) => deeds[deed] >= deedGoal(layer, deed)).length
  const waiting = growth >= LAYERS[layer].need && done < DEEDS_NEEDED
  return (
    <ul className={waiting ? 'deeds waiting' : 'deeds'} aria-label={`${done} of ${DEEDS_NEEDED} goals done`}>
      {DEEDS.map((deed) => {
        const goal = deedGoal(layer, deed)
        const share = Math.min(1, deeds[deed] / goal)
        return (
          <li key={deed} className={share >= 1 ? 'reached' : ''} aria-label={`${labels[deed]}: ${Math.floor(deeds[deed])} of ${goal}`}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r="21" />
              <circle cx="24" cy="24" r="21" strokeDasharray={DEED_RING} strokeDashoffset={DEED_RING * (1 - share)} />
            </svg>
            <Icon name={share >= 1 ? 'check' : deed === 'wonder' ? WONDER_ICONS[layer] : DEED_ICONS[deed]} />
            <span>{labels[deed]}</span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Growth in this layer, drawn as a trip: your own creature swims along the bar,
 * past everyone it is about to outgrow, to the goals that open the way up.
 */
function Growth() {
  const { layer, growth, design } = useGame()
  const you = useRef<HTMLImageElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const { need } = LAYERS[layer]
  const share = Math.min(1, growth / need)

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const sim = getSim()
      const { player, time } = sim
      // It gulps, flinches and hurries together with the real one.
      const gulp = Math.max(0, 1 - (time - player.gulpAt) / 0.3)
      const grown = sim.spurting ? Math.sin(sim.spurting * Math.PI) * 0.7 : 0
      const size = 1 + gulp * 0.2 + grown + (sim.feasting ? 0.25 : Math.min(1, sim.streak / 18) * 0.15)
      const tilt = player.hurt > 0.1 ? Math.sin(time * 60) * 14 * player.hurt : Math.sin(time * (sim.feasting ? 18 : 3)) * (sim.feasting ? 9 : 4)
      if (you.current) {
        you.current.style.transform = `translate(-50%, -50%) scale(${size * (1 + gulp * 0.12)}, ${size}) rotate(${tilt}deg)`
        you.current.style.opacity = player.dead ? '0.3' : '1'
      }
      bar.current?.toggleAttribute('data-feast', sim.feasting)
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div className="growth" ref={bar}>
      <div className="track" role="progressbar" aria-label="Growth in this layer" aria-valuenow={Math.round(share * 100)}>
        <i style={{ width: `${share * 100}%` }} />
        {Array.from({ length: SPURTS }, (_, i) => {
          const at = (i + 1) / SPURTS
          return (
            <span key={i} className={share >= at ? 'stop past' : 'stop'} style={{ left: `${at * 100}%` }}>
              {outgrownAt(layer, i + 1).slice(-1).map((id) => <img key={id} src={speciesThumb(id, SPECIES[id].design)} alt="" />)}
            </span>
          )
        })}
        <img className="you" ref={you} src={designThumb(design)} style={{ left: `${share * 100}%` }} alt="" />
      </div>
      <Deeds />
    </div>
  )
}

export function Hud() {
  const { layer, growth, dna, fresh, owned, studied, design, tally } = useGame()
  const health = useRef<SVGCircleElement>(null)
  const dash = useRef<SVGCircleElement>(null)
  const dark = useRef<HTMLDivElement>(null)
  const puff = useRef<HTMLButtonElement>(null)
  const pointers = useRef<(HTMLElement | null)[]>([])
  const alarms = useRef<(HTMLElement | null)[]>([])
  const visitor = useRef<HTMLElement>(null)
  const tideBar = useRef<HTMLElement>(null)
  const [tide, setTide] = useState<TideKind | null>(null)
  const [moved, setMoved] = useState(false)
  const [fight, setFight] = useState(false)
  const [duet, setDuet] = useState(false)
  const bossBar = useRef<HTMLElement>(null)
  const finder = useRef<HTMLDivElement>(null)
  const gloom = useRef<HTMLDivElement>(null)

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
      const { tides, time } = getSim()
      setTide(tides.now?.kind ?? null)
      if (tides.now && tideBar.current) tideBar.current.style.width = `${Math.max(0, (tides.now.until - time) / TIDES[tides.now.kind].seconds) * 100}%`
      const aim = (element: HTMLElement | null, at: { x: number; y: number } | null | undefined, reach: string) => {
        if (!element) return
        element.style.opacity = at ? '0.9' : '0'
        if (at) element.style.transform = `rotate(${Math.atan2(player.y - at.y, at.x - player.x)}rad) translate(${reach})`
      }
      const giant = getSim().cells.find((c) => c.elite && !c.dead)
      const boss = giant && Math.hypot(giant.x - player.x, giant.y - player.y) < 9 ? giant : null
      if (finder.current) {
        // A badge at the edge of the screen shows the way to the giant while it is out of sight.
        const unit = innerHeight / VIEW
        const x = giant ? (giant.x - player.x) * unit : 0
        const y = giant ? (player.y - giant.y) * unit : 0
        const room = { x: innerWidth / 2 - 190, y: innerHeight / 2 - 130 }
        const past = Math.max(Math.abs(x) / room.x, Math.abs(y) / room.y)
        const shown = !!giant && past > 1.12 && !player.dead
        finder.current.style.opacity = shown ? '1' : '0'
        if (shown) {
          finder.current.style.transform = `translate(${x / past}px, ${y / past}px) scale(${Math.max(0.72, 1.1 - past * 0.1)})`
          finder.current.style.setProperty('--turn', `${Math.atan2(y, x)}rad`)
        }
      }
      setFight(!!boss)
      if (boss && bossBar.current) bossBar.current.style.width = `${Math.max(0, boss.health / getSim().maxHealth(boss)) * 100}%`
      setDuet(!!getSim().calls.duet)
      const threat = tides.passer ? (tides.hidden(getSim()) ? 0.35 : 0.8) : 0
      if (gloom.current) gloom.current.style.opacity = String(threat)
      const { guest } = tides
      const guestAway = guest ? Math.hypot(guest.x - player.x, guest.y - player.y) : 99
      aim(visitor.current, guest && guestAway > 3 && guestAway < 15 ? guest : null, '25vh')
      if (guest && visitor.current) visitor.current.style.color = guestColor(guest.kind)
      const { feel } = player.stats
      const near = feel ? getSim().cells
        .filter((c) => c.habit === 'hunter' && !c.dead && c.scale > player.scale * 0.8)
        .map((c) => ({ x: c.x, y: c.y, d: Math.hypot(c.x - player.x, c.y - player.y) }))
        .filter(({ d }) => d > 2.6 && d < 5 + feel)
        .sort((a, b) => a.d - b.d) : []
      alarms.current.forEach((element, i) => aim(element, near[i], '15vh'))
      if (hasTrait('scent')) {
        const { plants, meat } = player.stats.mouths.reduce((all, m) => ({ plants: all.plants || m.plants, meat: all.meat || m.meat }), { plants: false, meat: false })
        const far = getSim().food
          .filter((f) => f.kind !== 'dna' && (f.kind === 'plant' ? plants : meat))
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
      <div className="gloom" ref={gloom} />

      <ol className="climb" aria-label={`Layer ${layer + 1} of ${LAYERS.length}`}>
        {LAYERS.map((water, i) => (
          <li key={water.name} className={i === layer ? 'here' : i < layer ? 'past' : ''} title={i <= layer ? water.name : undefined}>
            <span
              style={{
                background: `linear-gradient(${water.high}, ${water.mid} 55%, ${water.low})`,
                clipPath: `inset(${i <= layer ? 0 : 100}% 0 0 0)`,
              }}
            />
          </li>
        ))}
      </ol>

      <div className="purse">
        <span className="dna" aria-label={`${Math.floor(dna)} DNA`}><Icon name="dna" /> {Math.floor(dna)}</span>
      </div>

      <Growth />

      {tide && (
        <div className="tide" key={tide} style={{ '--c': TIDES[tide].color } as CSSProperties} role="status">
          <Icon name={TIDE_ICONS[tide]} />
          <span><b>{TIDES[tide].name}</b>{TIDES[tide].hint}</span>
          <i ref={tideBar} />
        </div>
      )}

      {fight && !tide && (
        <div className="boss on-water" role="status">
          {GIANTS[layer].name}
          <span className="bar"><b ref={bossBar} /></span>
        </div>
      )}

      <SoundButton />
      <button className="round pausing" onClick={() => setGame({ mode: 'pause' })} aria-label="Pause" title="Pause (Esc)"><Icon name="pause" /></button>
      <button className="round story" onClick={() => setGame({ mode: 'life' })} aria-label="Your story and what comes next" title="Your story (L)">
        <Icon name="life" />
      </button>
      <button className="round book" onClick={() => setGame({ mode: 'log' })} aria-label={`Species log, ${studied.length} studied`} title="Species log">
        <Icon name="log" />
      </button>

      <Notes />

      {owned.includes('scent') && [0, 1].map((i) => (
        <i key={i} className="pointer" ref={(element) => { pointers.current[i] = element }}><Icon name="play" /></i>
      ))}

      <div className="finder" ref={finder} aria-hidden="true">
        <i><Icon name="play" /></i>
        <img src={speciesThumb(eliteOf(layer).index, eliteOf(layer).design)} alt="" />
      </div>
      <i className="pointer guest" ref={visitor}><Icon name="trade" /></i>
      {statsOf(design).feel > 0 && [0, 1, 2].map((i) => (
        <i key={i} className="pointer alarm" ref={(element) => { alarms.current[i] = element }}><Icon name="play" /></i>
      ))}

      <div className="ruler" style={{ width: `${((RULER[layer] / micronsAt(getSim().depth)) / VIEW) * 100}vh` }}>{RULER[layer]} µm</div>

      {statsOf(design).cloud && (
        <button className="round puff" ref={puff} onClick={(e) => { getSim().puff(); e.currentTarget.blur() }} aria-label="Poison cloud" title="Poison cloud (Q)">
          <Icon name="cloud" />
        </button>
      )}

      <h2 className="layer-name" key={layer}>{LAYERS[layer].name}<small>{LAYERS[layer].hint}</small></h2>

      <button className="round calling" onClick={(e) => { getSim().calls.call(getSim()); e.currentTarget.blur() }} aria-label="Call to a creature" title="Call to a creature (F)">
        <Icon name="call" />
      </button>
      {moved && duet && tally.friend < 2 && <p className="tip">Press F again when the ring closes. Three times makes a friend.</p>}
      {moved && !duet && tally.friend === 0 && layer === 0 && growth > 12 && <p className="tip">Near a calm creature, press F to call to it.</p>}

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
