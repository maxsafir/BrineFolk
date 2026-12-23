import { Canvas } from '@react-three/fiber'
import { EditorScene } from './editor/EditorScene'
import { EditorUI } from './editor/EditorUI'
import { useGame } from './game/store'
import { Backdrop } from './scene/Backdrop'
import { GameScene } from './scene/GameScene'
import { Hud } from './ui/Hud'
import { End, Title } from './ui/Screens'

export function App() {
  const { mode } = useGame()
  return (
    <>
      <Canvas camera={{ position: [0, 0, 15], fov: 40, near: 0.1, far: 80 }} dpr={[1, 2]}>
        <Backdrop />
        {mode === 'edit' ? <EditorScene /> : <GameScene />}
      </Canvas>
      {mode === 'title' && <Title />}
      {mode === 'play' && <Hud />}
      {mode === 'edit' && <EditorUI />}
      {mode === 'end' && <End />}
    </>
  )
}
