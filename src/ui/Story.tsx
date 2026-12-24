import { useEffect, useState } from 'react'
import { inventName, setGame, useGame } from '../game/store'
import { FINALE, INTRO } from '../scene/StoryScenes'
import { stage } from '../scene/stage'
import { Icon } from './icons'

/** Shows each line from its own second on. Any key or click moves on. */
function useLines(lines: readonly [at: number, text: string][], end: number, onEnd: () => void) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const born = performance.now()
    const timer = setInterval(() => setNow((performance.now() - born) / 1000), 100)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (now > end) onEnd()
  }, [now > end])
  return { text: [...lines].reverse().find(([at]) => now >= at)?.[1] ?? '', now }
}

/** Space, Enter and Escape skip too. */
function useSkip(skip: () => void, on = true) {
  useEffect(() => {
    if (!on) return
    const down = (e: KeyboardEvent) => {
      if (!['Escape', 'Enter', 'Space'].includes(e.code)) return
      e.preventDefault()
      skip()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [on])
}

const WORDS: [number, string][] = [
  [0.6, 'All day, small dead things sink from the light.'],
  [INTRO.sink + 0.2, 'It takes them weeks to reach the bottom.'],
  [INTRO.land + 0.2, 'This one was only asleep.'],
  [INTRO.crack, ''],
]

export function Intro() {
  const { name } = useGame()
  const [skipped, setSkipped] = useState(false)
  const { text, now } = useLines(WORDS, 9999, () => {})
  const awake = skipped || now > INTRO.out + 1.2
  const skip = () => {
    stage.skip = true
    setSkipped(true)
  }
  useSkip(skip, !awake)
  const go = () => setGame({ mode: 'edit', name: name.trim() || inventName() })
  return (
    <main className="tale">
      {awake ? (
        <form className="naming" onSubmit={(e) => { e.preventDefault(); go() }}>
          <label htmlFor="kind">What is your kind called?</label>
          <div className="row">
            <input id="kind" value={name} maxLength={16} spellCheck={false} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setGame({ name: e.target.value })} />
            <button type="button" className="round" onClick={() => setGame({ name: inventName() })} aria-label="Another name" title="Another name"><Icon name="dice" /></button>
            <button className="round big" aria-label="Shape its body" title="Shape its body"><Icon name="play" /></button>
          </div>
        </form>
      ) : (
        <>
          <p key={text} className="on-water">{text}</p>
          <button className="skip on-water" onClick={skip}>Skip</button>
        </>
      )}
    </main>
  )
}

export function Finale() {
  const { name, tally } = useGame()
  const lives = tally.death + 1
  const done = () => setGame({ mode: 'end' })
  useSkip(done)
  const { text } = useLines([
    [0.8, `${name} reached the light.`],
    [FINALE.parade + 0.6, lives > 1 ? `It took ${lives} lives. Every one of them was you.` : 'It took a single life.'],
    [FINALE.heir + 0.6, 'One day, something like this may walk ashore.'],
  ], FINALE.end, done)
  return (
    <main className="tale">
      <p key={text} className="on-water">{text}</p>
      <button className="skip on-water" onClick={done}>Skip</button>
    </main>
  )
}
