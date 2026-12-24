import { useEffect, useRef, useState } from 'react'
import { play } from '../game/audio'
import { PARTNERS, PARTNER_MEAL, SHARE } from '../game/partners'
import { answerOffer, seatsOf, useGame } from '../game/store'
import { Icon } from './icons'
import { PartnerPic } from './Picture'

/** Eat the little guest, or let it move in. */
export function Offer() {
  const { offer, partners, owned, turns } = useGame()
  const [swap, setSwap] = useState(false)
  // Focus the card, not a button, so a dash with the space bar never answers by accident.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus(), [offer])
  if (!offer) return null
  const { name, now, fact } = PARTNERS[offer]
  const full = partners.length >= seatsOf(owned)
  const free = turns.includes('trade')
  const answer = (keep: boolean, instead?: (typeof partners)[number]) => {
    answerOffer(keep, instead)
    setSwap(false)
    play(keep ? 'gene' : 'bite')
  }
  return (
    <div className="offer" role="dialog" aria-label={`You caught ${name}`}>
      <div tabIndex={-1} ref={box}>
        <PartnerPic id={offer} />
        <h2>{name}</h2>
        <p>{fact}</p>
        {swap ? (
          <div className="row">
            {partners.map((id) => (
              <button key={id} className="choice" onClick={() => answer(true, id)}>
                <PartnerPic id={id} />
                <b>Swap out</b>
                <span>{PARTNERS[id].now}</span>
              </button>
            ))}
            <button className="round" onClick={() => setSwap(false)} aria-label="Back"><Icon name="undo" /></button>
          </div>
        ) : (
          <div className="row">
            <button className="choice eat" onClick={() => answer(false)}>
              <Icon name="bite" />
              <b>Eat</b>
              <span><Icon name="dna" /> {PARTNER_MEAL} DNA now</span>
            </button>
            <button className="choice keep" onClick={() => (full ? setSwap(true) : answer(true))}>
              <Icon name="trade" />
              <b>Keep</b>
              <span>{now}{!free && <>. Shares {Math.round(SHARE * 100)}% of your food</>}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
