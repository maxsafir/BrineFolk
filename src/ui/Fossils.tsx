import { useMemo } from 'react'
import { fossilThumb } from '../editor/thumbs'
import { loadFossils } from '../game/fossils'
import { legacyInfo } from '../game/legacy'
import { setGame } from '../game/store'
import { Icon } from './icons'
import { AXIS_ICONS } from './Life'

/** Every kind that reached the light, pressed in stone. */
export function Fossils() {
  const fossils = useMemo(loadFossils, [])
  return (
    <main className="log fossils">
      <header>
        <Icon name="fossil" />
        <h1>{fossils.length}<small> {fossils.length === 1 ? 'kind' : 'kinds'} remembered</small></h1>
        <button className="round" onClick={() => setGame({ mode: 'title' })} aria-label="Back" title="Back" autoFocus><Icon name="close" /></button>
      </header>
      <ul>
        {fossils.map((fossil, i) => (
          <li key={i}>
            <img src={fossilThumb(fossil.design)} alt="" />
            <b>{fossil.name}</b>
            <span>
              {fossil.legacies.map((id) => {
                const info = legacyInfo(id)
                return info && <i key={id} title={info.name}><Icon name={info.side === 1 ? 'both' : AXIS_ICONS[info.axis][info.side === 2 ? 1 : 0]} /></i>
              })}
            </span>
          </li>
        ))}
      </ul>
    </main>
  )
}
