import type { CSSProperties } from 'react'
import { play } from '../game/audio'
import { evolve, useGame } from '../game/store'
import { STARTERS, TREE, describe, isOpen, nodeById, pressure, priceOf, type Branch, type TreeNode } from '../game/tree'
import { Icon, type IconName } from '../ui/icons'
import { Picture } from '../ui/Picture'
import { refuse, setEditor, useEditor, type Tab } from './state'

export const BRANCH_COLORS: Record<Branch, string> = { feed: '#ff9f4a', move: '#5fd0ff', fight: '#ff5f7e', live: '#b9f06c' }

/** Distance of each ring from the creature in the middle, as a share of the height. */
const RINGS = [14.5, 23.5, 32.5, 41.5, 47]
const STRETCH = 1.42

const spot = (angle: number, radius: number) => {
  const a = (angle / 180) * Math.PI
  return { x: Math.sin(a) * radius * STRETCH, y: -Math.cos(a) * radius }
}
const placeOf = (n: TreeNode) => spot(n.angle, RINGS[n.ring])

function tendril(n: TreeNode) {
  const from = n.parent ? nodeById(n.parent)! : null
  const start = from ? placeOf(from) : { x: 0, y: 0 }
  const end = placeOf(n)
  // Leave along the parent's direction, then curl over to the branch.
  const bend = spot(from?.angle ?? n.angle, from ? (RINGS[from.ring] + RINGS[n.ring]) / 2 : 5)
  return `M${start.x} ${start.y}Q${bend.x} ${bend.y} ${end.x} ${end.y}`
}

const TAB_FOR: Record<TreeNode['gives']['kind'], Tab | null> = { part: 'parts', gene: 'parts', inside: 'insides', skin: 'shape', trait: null }

/** What rivals have learned from how you play. */
function Rivals({ owned }: { owned: readonly string[] }) {
  const p = pressure(owned)
  const rows: [IconName, string, number][] = [
    ['health', 'Hunters get tougher as you fight better', p.fight],
    ['speed', 'Hunters get faster as you move better', p.move],
    ['bite', 'Hunters bite harder as you feed and live better', (p.feed + p.live) / 2],
  ]
  return (
    <ul className="rivals" aria-label="How rivals have adapted">
      <li className="face"><Icon name="rival" /></li>
      {rows.map(([icon, label, level]) => (
        <li key={icon} title={label} aria-label={`${label}: ${Math.round(level)}`}>
          <Icon name={icon} />
          <span>{Array.from({ length: 5 }, (_, i) => <i key={i} className={level > i * 1.6 ? 'on' : ''} />)}</span>
        </li>
      ))}
    </ul>
  )
}

export function Tree() {
  const { owned, fresh, dna } = useGame()
  const { node: chosen } = useEditor()
  const focus = chosen ? nodeById(chosen) : null

  const buy = (n: TreeNode) => {
    if (evolve(n.id)) play('gene')
    else refuse()
  }

  return (
    <>
      <div className="tree">
        <svg viewBox="-75 -50 150 100" aria-hidden="true">
          {TREE.filter((n) => owned.includes(n.id)).map((n) => <path key={n.id} d={tendril(n)} className="under" />)}
          {TREE.map((n) => (
            <path
              key={n.id}
              d={tendril(n)}
              className={owned.includes(n.id) ? 'grown' : isOpen(n, owned) ? 'open' : ''}
              style={{ '--c': BRANCH_COLORS[n.branch] } as CSSProperties}
            />
          ))}
        </svg>
        {TREE.map((n) => {
          const { x, y } = placeOf(n)
          const mine = owned.includes(n.id)
          const open = isOpen(n, owned)
          const price = priceOf(n, owned)
          const state = mine ? 'grown' : !open ? 'closed' : price <= dna ? 'open ready' : 'open'
          const { name } = describe(n.gives)
          return (
            <button
              key={n.id}
              className={`branch ${state}${chosen === n.id ? ' chosen' : ''}${fresh.includes(n.id) ? ' fresh' : ''}`}
              style={{ left: `${50 + x / 1.5}%`, top: `${50 + y}%`, '--c': BRANCH_COLORS[n.branch] } as CSSProperties}
              aria-label={`${name}, ${mine ? 'evolved' : open ? `${price} DNA` : 'not reachable yet'}`}
              aria-pressed={chosen === n.id}
              onClick={() => {
                setEditor({ node: n.id })
                play('tick')
              }}
              onDoubleClick={() => open && buy(n)}
            >
              <Picture gives={n.gives} />
              {open && <small>{price}</small>}
            </button>
          )
        })}
      </div>

      <Rivals owned={owned} />

      {focus && (
        <aside className="card" style={{ '--c': BRANCH_COLORS[focus.branch] } as CSSProperties} aria-live="polite">
          <Picture gives={focus.gives} />
          <h2>{describe(focus.gives).name}</h2>
          <p>{describe(focus.gives).fact}</p>
          {owned.includes(focus.id) ? (
            TAB_FOR[focus.gives.kind] && !STARTERS.includes(focus.id) && (
              <button className="buy have" onClick={() => setEditor({ tab: TAB_FOR[focus.gives.kind]!, preview: null })}>Use it</button>
            )
          ) : isOpen(focus, owned) ? (
            <button className="buy" aria-disabled={priceOf(focus, owned) > dna} onClick={() => buy(focus)}>
              Evolve <Icon name="dna" /> {priceOf(focus, owned)}
            </button>
          ) : (
            <span className="needs" title="Evolve this first">
              <Icon name="lock" />
              <button onClick={() => setEditor({ node: focus.parent })} aria-label={`Needs ${describe(nodeById(focus.parent!)!.gives).name}`}>
                <Picture gives={nodeById(focus.parent!)!.gives} />
              </button>
            </span>
          )}
        </aside>
      )}
    </>
  )
}
