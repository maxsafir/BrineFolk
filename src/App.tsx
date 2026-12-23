import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Suspense } from 'react'
import { useProgress } from './game/store'
import { Microbe } from './microbe/Microbe'
import { GeneBuilder } from './ui/GeneBuilder'
import { Hud } from './ui/Hud'
import { Hunter } from './water/Hunter'
import { Motes } from './water/Motes'
import { Partner } from './water/Partner'
import { Atmosphere, Grains } from './water/Water'

export function App() {
  const { builderOpen } = useProgress()

  return (
    <>
      <Canvas camera={{ position: [0, 2.2, 7], fov: 55 }}>
        <Atmosphere />
        <Suspense fallback={null}>
          <Physics gravity={[0, 0, 0]} paused={builderOpen}>
            <group visible={!builderOpen}>
              <Grains />
              <Motes />
              <Partner />
              <Hunter home={[-13, 0, -9]} />
              <Hunter home={[10, 2, 2]} />
            </group>
            <Microbe />
          </Physics>
        </Suspense>
      </Canvas>
      {builderOpen ? <GeneBuilder /> : <Hud />}
    </>
  )
}
