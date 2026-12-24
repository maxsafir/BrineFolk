import { Canvas } from '@react-three/fiber'
import { useEffect } from 'react'
import { EditorScene } from './editor/EditorScene'
import { EditorUI } from './editor/EditorUI'
import { startAudio } from './game/audio'
import { useSettings } from './game/settings'
import { useGame } from './game/store'
import { Backdrop } from './scene/Backdrop'
import { GameScene } from './scene/GameScene'
import { LifeScene } from './scene/LifeScene'
import { LAYERS } from './sim/layers'
import { Fossils } from './ui/Fossils'
import { Hud } from './ui/Hud'
import { Life } from './ui/Life'
import { Log } from './ui/Log'
import { Offer } from './ui/Offer'
import { Pause, Title } from './ui/Menu'
import { Finale, Intro } from './ui/Story'
import { FinaleScene, IntroScene } from './scene/StoryScenes'

export function App() {
  const { mode, layer } = useGame()
  // Ink and paper pick up a little of the water around them.
  useEffect(() => {
    const { low, high } = LAYERS[layer]
    const { style } = document.documentElement
    style.setProperty('--ink', `color-mix(in srgb, ${low} 45%, #120b0d)`)
    style.setProperty('--paper', `color-mix(in srgb, ${high} 13%, #f7ecd0)`)
  }, [layer])
  // Browsers only allow sound after a click or key press, and can pause it again later.
  const { still } = useSettings()
  useEffect(() => {
    document.documentElement.toggleAttribute('data-still', still)
  }, [still])

  useEffect(() => {
    const wake = () => startAudio()
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [])
  return (
    <>
      <Canvas camera={{ position: [0, 0, 15], fov: 40, near: 0.1, far: 80 }} dpr={[1, 2]}>
        <Backdrop />
        {mode === 'edit' ? <EditorScene /> : mode === 'intro' ? <IntroScene /> : mode === 'finale' ? <FinaleScene /> : mode === 'life' || mode === 'end' ? <LifeScene /> : <GameScene />}
      </Canvas>
      {mode === 'title' && <Title />}
      {mode === 'intro' && <Intro />}
      {mode === 'pause' && <Pause />}
      {mode === 'finale' && <Finale />}
      {mode === 'play' && <><Hud /><Offer /></>}
      {mode === 'log' && <Log />}
      {mode === 'edit' && <EditorUI />}
      {(mode === 'life' || mode === 'end') && <Life />}
      {mode === 'fossils' && <Fossils />}
    </>
  )
}
