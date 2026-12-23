import { useEffect, useState } from 'react'
import {
  BASE_TRAITS,
  COSTS,
  GENES,
  ROOM,
  SITES,
  SITE_NAMES,
  TRAIT_NAMES,
  geneById,
  traitsOf,
  type Gene,
  type Site,
  type Traits,
} from '../game/genes'
import { divideWith, hasRoom, setBuilderOpen, setGene, useProgress } from '../game/store'

const RADIUS = 42
const ARC_GAP = 5

const TRAITS = Object.keys(BASE_TRAITS) as (keyof Traits)[]

function point(degrees: number, radius = RADIUS) {
  const angle = ((degrees - 90) * Math.PI) / 180
  return { x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius }
}

function arc(index: number) {
  const width = 360 / SITES.length
  const start = point(index * width - width / 2 + ARC_GAP)
  const end = point(index * width + width / 2 - ARC_GAP)
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`
}

function describe(trait: keyof Traits, value: number) {
  if (trait === 'light') return `+${value.toFixed(1)} a second`
  const percent = Math.round((value - 1) * 100)
  return `${percent > 0 ? '+' : ''}${percent}%`
}

const isGood = (trait: keyof Traits, value: number) => value > BASE_TRAITS[trait] !== COSTS.has(trait)

function Effects({ traits }: { traits: Partial<Traits> }) {
  return (
    <ul className="effects">
      {TRAITS.filter((trait) => traits[trait] !== undefined && traits[trait] !== BASE_TRAITS[trait]).map((trait) => (
        <li key={trait} className={isGood(trait, traits[trait]!) ? 'good' : 'bad'}>
          <span>{TRAIT_NAMES[trait]}</span> <b>{describe(trait, traits[trait]!)}</b>
        </li>
      ))}
    </ul>
  )
}

function GeneCard({ gene, action, onPick, disabled, chosen }: {
  gene: Gene
  action: string
  onPick: () => void
  disabled?: boolean
  chosen?: boolean
}) {
  return (
    <button className={chosen ? 'gene chosen' : 'gene'} onClick={onPick} disabled={disabled} aria-pressed={chosen}>
      <strong>{gene.name}</strong>
      <em>{gene.change}</em>
      <span>{gene.result}</span>
      <Effects traits={gene.traits} />
      <small>{action}</small>
    </button>
  )
}

/** The cell's DNA drawn as a loop around its live body. Each arc is one gene site. */
export function GeneBuilder() {
  const { genome, found, offers } = useProgress()
  const [site, setSite] = useState<Site>('tail')
  const used = Object.keys(genome).length
  const total = traitsOf(genome)

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.code === 'KeyG' || event.code === 'Escape') setBuilderOpen(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])

  const siteGenes = GENES.filter((gene) => gene.site === site)
  const known = siteGenes.filter((gene) => found.includes(gene.id))
  const unknown = siteGenes.length - known.length

  return (
    <div className="builder">
      <section className="totals">
        <h1>Your genes</h1>
        <p>
          {used} of {ROOM} changes in use
        </p>
        {used > 0 ? <Effects traits={total} /> : <p>This is the cell you started with.</p>}
        <button onClick={() => setBuilderOpen(false)}>Back to the water (G)</button>
      </section>

      <div className="loop">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {SITES.map((name, i) => (
            <path
              key={name}
              d={arc(i)}
              className={[genome[name] ? 'changed' : '', name === site && !offers.length ? 'selected' : ''].join(' ')}
            />
          ))}
        </svg>
        {SITES.map((name, i) => {
          const { x, y } = point((i * 360) / SITES.length)
          const id = genome[name]
          return (
            <button
              key={name}
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-pressed={name === site}
              disabled={offers.length > 0}
              onClick={() => setSite(name)}
            >
              {SITE_NAMES[name]}
              <small>{id ? geneById(id).name : 'Original'}</small>
            </button>
          )
        })}
      </div>

      <section className="choices">
        {offers.length > 0 ? (
          <>
            <h2>Divide, keep one change</h2>
            <p>Copying DNA is never perfect.</p>
            {offers.map(geneById).map((gene) => (
              <GeneCard
                key={gene.id}
                gene={gene}
                action={hasRoom(genome, gene.site) ? `Goes in ${SITE_NAMES[gene.site]}` : 'No room now, saved for later'}
                onPick={() => {
                  divideWith(gene.id as (typeof offers)[number])
                  setSite(gene.site)
                }}
              />
            ))}
          </>
        ) : (
          <>
            <h2>{SITE_NAMES[site]}</h2>
            {known.map((gene) => {
              const chosen = genome[site] === gene.id
              const blocked = !chosen && !hasRoom(genome, site)
              return (
                <GeneCard
                  key={gene.id}
                  gene={gene}
                  chosen={chosen}
                  disabled={blocked}
                  action={chosen ? 'In use. Select to remove' : blocked ? 'Remove another change first' : 'Select to use'}
                  onPick={() => setGene(site, chosen ? null : gene.id)}
                />
              )
            })}
            {unknown > 0 && (
              <p>
                {unknown === 1 ? '1 change' : `${unknown} changes`} not found yet. Eat and divide to find more.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
