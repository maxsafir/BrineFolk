import { Canvas } from '@react-three/fiber'
import { useEffect } from 'react'
import { EditorScene } from './editor/EditorScene'
import { EditorUI } from './editor/EditorUI'
import { startAudio } from './game/audio'
import { useGame } from './game/store'
import { Backdrop } from './scene/Backdrop'
import { GameScene } from './scene/GameScene'
import { Hud } from './ui/Hud'
import { Log } from './ui/Log'
import { End, Title } from './ui/Screens'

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
        {mode === 'edit' ? <EditorScene /> : <GameScene />}
      </Canvas>
      {mode === 'title' && <Title />}
      {mode === 'play' && <Hud />}
      {mode === 'log' && <Log />}
      {mode === 'edit' && <EditorUI />}
      {mode === 'end' && <End />}
    </>
  )
}
