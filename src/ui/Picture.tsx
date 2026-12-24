import { INSIDES } from '../creature/catalog'
import type { Organelle } from '../creature/design'
import { PARTNERS, type PartnerId } from '../game/partners'
import { geneThumb, partThumb, skinThumb } from '../editor/thumbs'
import { nodeById, type Gives, type TraitId } from '../game/tree'
import { Icon, type IconName } from './icons'

const TRAIT_ICONS: Record<TraitId, IconName> = {
  gut: 'gut', scent: 'scent', quiet: 'quiet', shade: 'shade', memory: 'memory', room1: 'energy', room2: 'energy', twin1: 'twin', twin2: 'twin',
  seat: 'trade', rage: 'bite', rush: 'dash',
}

const line = { fill: 'none', stroke: 'rgb(255 255 255 / 0.75)', strokeWidth: 2.4, strokeLinecap: 'round' } as const

/** Little portraits of the bodies inside a cell. */
export function OrganellePic({ id }: { id: Organelle }) {
  const { color } = INSIDES[id]
  return (
    <svg viewBox="0 0 48 48" className="picture" aria-hidden="true">
      {id === 'power' && <><ellipse cx="24" cy="24" rx="19" ry="11" fill={color} transform="rotate(-24 24 24)" /><path d="M11 30c3-9 5 3 9-6s5 3 9-6 4 1 7-4" {...line} /></>}
      {id === 'store' && <><circle cx="24" cy="24" r="17" fill={color} opacity="0.85" /><circle cx="24" cy="24" r="17" {...line} /><path d="M14 20a11 11 0 0 1 8-8" {...line} strokeWidth="3.4" /></>}
      {id === 'stone' && <><circle cx="24" cy="24" r="17" fill={color} opacity="0.35" /><circle cx="24" cy="24" r="17" {...line} /><path d="M24 34l-8-7 4-7h8l4 7z" fill={color} /></>}
      {id === 'core' && <><circle cx="24" cy="24" r="16" fill={color} /><circle cx="29" cy="20" r="6" fill="#fff" opacity="0.5" /><path d="M12 26c5 5 9-3 14 3s7 1 9-1" {...line} /></>}
      {id === 'green' && <><ellipse cx="24" cy="24" rx="19" ry="12" fill={color} /><path d="M12 21h8M12 25h8M12 29h8M25 18h9M25 22h11M25 26h10M25 30h7" {...line} stroke="#2c7a35" /></>}
    </svg>
  )
}

/** A small colony of each kind of guest. */
export function PartnerPic({ id }: { id: PartnerId }) {
  const { color } = PARTNERS[id]
  const spots = [[24, 12], [35, 20], [31, 34], [17, 34], [13, 20], [24, 24]]
  const [rx, ry] = { rowers: [2.6, 8], greens: [6.4, 6.4], lamps: [4.4, 4.4], guards: [3.8, 6.5], cleaners: [7, 3.8], brewers: [6, 4.6] }[id]
  return (
    <svg viewBox="0 0 48 48" className="picture" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={color} opacity="0.2" />
      {spots.map(([x, y], i) => (
        <g key={i} transform={`rotate(${i * 60} ${x} ${y})`}>
          {id === 'lamps' && <circle cx={x} cy={y} r="7.5" fill={color} opacity="0.35" />}
          <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={color} />
          <ellipse cx={x - rx * 0.25} cy={y - ry * 0.35} rx={rx * 0.35} ry={ry * 0.25} fill="#fff" opacity="0.7" />
        </g>
      ))}
    </svg>
  )
}

export function Picture({ gives }: { gives: Gives }) {
  const { kind, id } = gives
  if (kind === 'inside') return <OrganellePic id={id} />
  if (kind === 'trait') return <span className="picture trait"><Icon name={TRAIT_ICONS[id]} />{(id === 'room2' || id === 'twin2') && <b>2</b>}</span>
  const url = kind === 'part' ? partThumb(id) : kind === 'gene' ? geneThumb(id) : skinThumb(id)
  return <img className="picture" src={url} alt="" draggable={false} />
}

/** The picture for any branch of the tree. */
export function BranchPicture({ id }: { id: string }) {
  const node = nodeById(id)
  return node ? <Picture gives={node.gives} /> : null
}
