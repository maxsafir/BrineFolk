import { useEffect, useMemo, type CSSProperties } from 'react'
import { designThumb, speciesThumb } from '../editor/thumbs'
import { play } from '../game/audio'
import { AXES, AXIS_NAMES, legaciesOf, legacyId, turnById, type Axis, type Legacy, type Tally } from '../game/legacy'
import { pendingTurn, restart, setGame, takeTurn, useGame, type Game, type Moment } from '../game/store'
import { describe, nodeById } from '../game/tree'
import { LAYERS, SPECIES } from '../sim/layers'
import { resetSim } from '../sim/sim'
import { Icon, type IconName } from './icons'
import { tryOut, useLifeView } from './lifeView'
import { BranchPicture, PartnerPic } from './Picture'
import { PARTNERS } from '../game/partners'
import { SoundButton } from './SoundButton'

export const TURN_ICONS: Record<string, IconName> = {
  graze: 'plant', scavenge: 'snow', hunt: 'bite', stand: 'guard', bluff: 'bulk', flee: 'dash',
  alone: 'health', trade: 'trade', family: 'twin', learn: 'sight', change: 'dice', rule: 'crown',
}
export const AXIS_ICONS: Record<Axis, [IconName, IconName]> = {
  diet: ['plant', 'bite'], temper: ['sight', 'rival'], motion: ['guard', 'dash'], bond: ['one', 'twin'],
}
export const DEED_ICONS: Record<string, IconName> = { study: 'sight', giant: 'rival', wonder: 'spark' }

/** What put each scale where it is, in numbers the player can recognize. */
const REASONS: Record<Axis, [IconName, keyof Tally, string][]> = {
  diet: [['plant', 'plant', 'plants eaten'], ['bite', 'meat', 'meat eaten']],
  temper: [['sight', 'study', 'species studied'], ['rival', 'kill', 'creatures beaten']],
  motion: [['dash', 'dash', 'dashes']],
  bond: [['twin', 'kept', 'partners kept'], ['friend', 'friend', 'friends made'], ['bite', 'eaten', 'partners eaten']],
}

const KIND_NAMES: Record<Moment['kind'], string> = {
  evolve: 'Evolved', mutation: 'Mutation', gene: 'Absorbed gene', giant: 'Beat a giant', kept: 'Kept partner', eaten: 'Ate partner', turn: 'Chose', death: 'Died', deed: 'Layer goal', friend: 'Befriended',
}

function momentName({ kind, id }: Moment) {
  if (kind === 'turn') return turnById(id)?.name
  if (kind === 'kept' || kind === 'eaten') return PARTNERS[id as keyof typeof PARTNERS]?.name
  if (kind === 'giant' || kind === 'death' || kind === 'deed') return ''
  if (kind === 'friend') return SPECIES[Number(id)].name
  const node = nodeById(id)
  return node && describe(node.gives).name
}

function MomentDot({ moment }: { moment: Moment }) {
  const { kind, id } = moment
  const name = momentName(moment)
  const label = name ? `${KIND_NAMES[kind]}: ${name}` : KIND_NAMES[kind]
  return (
    <li className={`moment m-${kind}`} title={label} aria-label={label}>
      {kind === 'giant' || kind === 'friend' ? <img className="picture" src={speciesThumb(Number(id), SPECIES[Number(id)].design)} alt="" />
        : kind === 'death' ? <Icon name="skull" />
        : kind === 'deed' ? <Icon name={DEED_ICONS[id]} />
        : kind === 'turn' ? <Icon name={TURN_ICONS[id] ?? 'tree'} />
        : kind === 'kept' || kind === 'eaten' ? <PartnerPic id={id as keyof typeof PARTNERS} />
        : <BranchPicture id={id} />}
      {(kind === 'mutation' || kind === 'gene' || kind === 'eaten' || kind === 'friend') && <Icon name={kind === 'friend' ? 'friend' : kind === 'mutation' ? 'dice' : kind === 'gene' ? 'dna' : 'bite'} />}
    </li>
  )
}

/** The life so far, laid down like mud on the sea floor: oldest at the bottom. */
function Strata({ game }: { game: Game }) {
  const { story, layer, portraits, design, finished } = game
  return (
    <ol className="strata" aria-label="Your story, layer by layer">
      <li className="someday" aria-label="The next age">
        <span>?</span>
      </li>
      {LAYERS.map((water, i) => {
        const past = i < layer || finished
        const moments = story.filter((m) => m.layer === i)
        return (
          <li key={water.name} className={i > layer ? 'ahead' : i === layer && !finished ? 'here' : ''} style={{ background: `linear-gradient(100deg, ${water.mid}, ${water.low} 75%)` } as CSSProperties} aria-label={water.name}>
            {i <= layer && <img className="portrait" src={designThumb(past ? portraits[i] ?? design : design)} alt={`Your body in ${water.name}`} />}
            <ul>{moments.slice(-22).map((moment, k) => <MomentDot key={k} moment={moment} />)}</ul>
          </li>
        )
      }).reverse()}
    </ol>
  )
}

/** One gift, written beside the part of the creature it would shape. */
function Gift({ legacy, before, game, onPick }: { legacy: Legacy; before: Legacy; game: Game; onPick?: () => void }) {
  const { axis, value, name, later, now, strength, side } = legacy
  const [low, high] = AXIS_ICONS[axis]
  const changed = before.side !== side
  const inner = (
    <>
      <h3>{name}<span aria-label={`Strength ${strength} of 3`}>{[1, 2, 3].map((n) => <i key={n} className={n <= strength ? 'on' : ''} />)}</span></h3>
      <p>{onPick ? now : later}</p>
      <div className="scale" aria-label={`${AXIS_NAMES[axis][0]} to ${AXIS_NAMES[axis][1]}: ${Math.round(value * 100)}`} title={`${AXIS_NAMES[axis][0]} or ${AXIS_NAMES[axis][1].toLowerCase()}`}>
        <Icon name={low} />
        <span className="line">
          <i className="ghost" style={{ left: `${50 + before.value * 48}%` }} />
          <b style={{ left: `${50 + value * 48}%` }} />
        </span>
        <Icon name={high} />
      </div>
      <div className="why">
        {REASONS[axis].map(([icon, key, label]) => <span key={key} title={label}><Icon name={icon} />{game.tally[key]}</span>)}
      </div>
    </>
  )
  const className = `gift ${axis}${changed ? ' changed' : ''}`
  return onPick ? <button className={className} data-call={axis} onClick={onPick} aria-label={`Pass on ${name}. ${now}`}>{inner}</button> : <div className={className} data-call={axis}>{inner}</div>
}

/** What a whole life came to. */
function Sum({ game }: { game: Game }) {
  const { tally, seconds } = game
  const rows: [IconName, number | string, string][] = [
    ['again', `${Math.max(1, Math.round(seconds / 60))} min`, 'swimming'],
    ['plant', Math.round(tally.plant + tally.meat), 'meals'],
    ['rival', tally.kill, 'beaten'],
    ['friend', tally.friend, 'befriended'],
    ['skull', tally.death, 'deaths'],
  ]
  return <ul className="sum">{rows.map(([icon, value, label]) => <li key={label}><Icon name={icon} /><b>{value}</b> {label}</li>)}</ul>
}

/** The fork in the road after a layer: three ways to go, and no way back. */
function Fork({ game }: { game: Game }) {
  const options = pendingTurn(game)
  const { trial } = useLifeView()
  if (!options) return null
  return (
    <div className="fork">
      {options.map((turn) => (
        <button
          key={turn.id}
          className={trial === turn.id ? 'on' : ''}
          onPointerEnter={() => tryOut(turn.id)}
          onFocus={() => tryOut(turn.id)}
          onPointerLeave={() => tryOut(null)}
          onBlur={() => tryOut(null)}
          onClick={() => {
            tryOut(null)
            takeTurn(turn.id)
            play('turn')
          }}
        >
          <Icon name={TURN_ICONS[turn.id]} />
          <b>{turn.name}</b>
          <span>{turn.now}</span>
          <small>
            {AXES.filter((axis) => turn.push[axis]).map((axis) => (
              <i key={axis} className={axis}>{Array.from({ length: Math.abs(turn.push[axis]!) > 0.3 ? 2 : 1 }, (_, k) => <Icon key={k} name={AXIS_ICONS[axis][turn.push[axis]! > 0 ? 1 : 0]} />)}</i>
            ))}
          </small>
        </button>
      ))}
    </div>
  )
}

export function Life() {
  const game = useGame()
  const { trial } = useLifeView()
  const { mode, name, turns } = game
  const ending = mode === 'end'
  const waiting = !!pendingTurn(game)
  const before = useMemo(() => legaciesOf(game), [game])
  const after = trial && waiting ? legaciesOf({ ...game, turns: [...turns, trial] }) : before

  useEffect(() => () => tryOut(null), [])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if ((e.key === 'Escape' || e.key.toLowerCase() === 'l') && !waiting && !ending) setGame({ mode: 'play' })
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [waiting, ending])

  return (
    <main className={`life${ending ? ' ending' : ''}`}>
      <Strata game={game} />
      <SoundButton />
      <section>
        <label className="kind" title="Name your kind">
          <input value={name} maxLength={16} spellCheck={false} aria-label="The name of your kind" onChange={(e) => setGame({ name: e.target.value })} />
          <Icon name="pencil" />
        </label>
        <p className="someday-note">{ending ? 'Choose one gift to pass on to your next kind' : 'What your kind could become one day'}</p>
        <svg className="leaders" aria-hidden="true">{AXES.map((axis) => <g key={axis}><path data-line={axis} className="under" /><path data-line={axis} /></g>)}</svg>
        <div className="gifts">
          {after.map((legacy, i) => (
            <Gift key={legacy.axis} legacy={legacy} before={before[i]} game={game}
              onPick={ending ? () => { play('turn'); resetSim(); restart(legacyId(legacy)) } : undefined} />
          ))}
        </div>
        {ending && <Sum game={game} />}
        {waiting ? <Fork game={game} /> : (
          <div className="row">
            {ending ? (
              <ul className="menu small">
                <li><button onClick={() => setGame({ mode: 'play', growth: 0 })}>Keep swimming</button></li>
                <li><button onClick={() => setGame({ mode: 'title', growth: 0 })}>Main menu</button></li>
              </ul>
            ) : (
              <button className="round big" onClick={() => setGame({ mode: 'play' })} aria-label="Back to the water" title="Back to the water"><Icon name="play" /></button>
            )}
          </div>
        )}
      </section>
    </main>
  )
}
