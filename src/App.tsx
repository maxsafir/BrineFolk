import { Canvas } from '@react-three/fiber'
import { useEffect } from 'react'
import { EditorScene } from './editor/EditorScene'
import { EditorUI } from './editor/EditorUI'
import { startAudio } from './game/audio'
import { useGame } from './game/store'
import { Backdrop } from './scene/Backdrop'
import { GameScene } from './scene/GameScene'
import { LifeScene } from './scene/LifeScene'
import { Fossils } from './ui/Fossils'
import { Hud } from './ui/Hud'
import { Life } from './ui/Life'
import { Log } from './ui/Log'
import { Offer } from './ui/Offer'
import { Title } from './ui/Screens'

export function App() {
  const { mode } = useGame()
  // Browsers only allow sound after a click or key press, and can pause it again later.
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
        {mode === 'edit' ? <EditorScene /> : mode === 'life' || mode === 'end' ? <LifeScene /> : <GameScene />}
      </Canvas>
      {mode === 'title' && <Title />}
      {mode === 'play' && <><Hud /><Offer /></>}
      {mode === 'log' && <Log />}
      {mode === 'edit' && <EditorUI />}
      {(mode === 'life' || mode === 'end') && <Life />}
      {mode === 'fossils' && <Fossils />}
    </>
  )
}
