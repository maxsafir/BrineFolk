import { useEffect, useState, type ReactNode } from 'react'
import { applyVolume, play } from '../game/audio'
import { loadFossils } from '../game/fossils'
import { HARDNESS, setSettings, useSettings, type Settings } from '../game/settings'
import { getGame, pendingTurn, restart, setGame, useGame } from '../game/store'
import { LAYERS } from '../sim/layers'
import { resetSim } from '../sim/sim'
import { Icon, type IconName } from './icons'
import { SoundButton } from './SoundButton'

function Item({ children, onClick, first }: { children: ReactNode; onClick: () => void; first?: boolean }) {
  return <li><button autoFocus={first} onClick={() => { play('tick'); onClick() }}>{children}</button></li>
}

function Volume({ icon, label, name }: { icon: IconName; label: string; name: 'music' | 'effects' }) {
  const settings = useSettings()
  return (
    <label className="setting">
      <span>{label}</span>
      <Icon name={icon} />
      <input type="range" min={0} max={1} step={0.05} value={settings[name]}
        onChange={(e) => { setSettings({ [name]: Number(e.target.value) }); applyVolume() }}
        onPointerUp={() => play('eat')} />
    </label>
  )
}

function Switch({ label, name }: { label: string; name: keyof Pick<Settings, 'shake' | 'still'> }) {
  const settings = useSettings()
  return (
    <button className="setting" role="switch" aria-checked={settings[name]} onClick={() => { setSettings({ [name]: !settings[name] }); play('tick') }}>
      <span>{label}</span>
      <i className="switch" />
    </button>
  )
}

const KEYS: [string, string][] = [
  ['Mouse or W A S D', 'Swim'], ['Click or Space', 'Dash'], ['F', 'Call to a creature'], ['Right click or Q', 'Poison cloud'],
  ['E', 'Change your body'], ['L', 'Your story'], ['Esc', 'Pause'],
]

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { hard } = useSettings()
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', down, true)
    return () => window.removeEventListener('keydown', down, true)
  }, [onClose])
  return (
    <div className="veil" role="dialog" aria-label="Settings">
      <div className="sheet settings">
        <header>
          <h2>Settings</h2>
          <button className="round" onClick={onClose} aria-label="Close" autoFocus><Icon name="close" /></button>
        </header>
        <section>
          <Volume icon="music" label="Music" name="music" />
          <Volume icon="sound" label="Sounds" name="effects" />
          <Switch label="Shake when hit" name="shake" />
          <Switch label="Less flashing" name="still" />
          <h3>How rough is the sea?</h3>
          <div className="hardness">
            {HARDNESS.map(({ name }, i) => (
              <button key={name} aria-pressed={hard === i} onClick={() => { setSettings({ hard: i as Settings['hard'] }); play('tick') }}>{name}</button>
            ))}
          </div>
          <p>{HARDNESS[hard].note}</p>
        </section>
        <dl>
          {KEYS.map(([key, what]) => <div key={key}><dt>{what}</dt><dd>{key}</dd></div>)}
        </dl>
      </div>
    </div>
  )
}

/** The first screen. The name of the game swims in the water behind it. */
export function Title() {
  const game = useGame()
  const [settings, setSettingsOpen] = useState(false)
  const [sure, setSure] = useState(false)
  const { layer, growth, name } = game
  const begun = layer > 0 || growth > 0
  const start = () => {
    resetSim()
    restart()
  }
  return (
    <main className="title">
      <SoundButton />
      <h1 className="unseen">Brinefolk</h1>
      <ul className="menu">
        {begun && <Item first onClick={() => setGame({ mode: pendingTurn(getGame()) ? 'life' : 'play' })}>Continue <small>{name}, {LAYERS[layer].name}</small></Item>}
        {sure ? (
          <li className="sure">
            <span>Leave {name} behind?</span>
            <button onClick={start} autoFocus>Yes</button>
            <button onClick={() => setSure(false)}>No</button>
          </li>
        ) : <Item first={!begun} onClick={() => (begun ? setSure(true) : start())}>New kind</Item>}
        {loadFossils().length > 0 && <Item onClick={() => setGame({ mode: 'fossils' })}>Fossils</Item>}
        <Item onClick={() => setSettingsOpen(true)}>Settings</Item>
      </ul>
      {settings && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </main>
  )
}

export function Pause() {
  const { name, layer } = useGame()
  const [settings, setSettingsOpen] = useState(false)
  useEffect(() => {
    const down = (e: KeyboardEvent) => e.key === 'Escape' && setGame({ mode: 'play' })
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])
  return (
    <main className="title pause">
      <SoundButton />
      <h1 className="on-water">{name}<small>{LAYERS[layer].name}</small></h1>
      <ul className="menu">
        <Item first onClick={() => setGame({ mode: 'play' })}>Keep swimming</Item>
        <Item onClick={() => setGame({ mode: 'edit' })}>Change your body</Item>
        <Item onClick={() => setGame({ mode: 'life' })}>Your story</Item>
        <Item onClick={() => setSettingsOpen(true)}>Settings</Item>
        <Item onClick={() => setGame({ mode: 'title' })}>Main menu</Item>
      </ul>
      {settings && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </main>
  )
}
