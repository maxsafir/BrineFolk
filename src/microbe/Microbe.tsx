import { useFrame } from '@react-three/fiber'
import { BallCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import { Color, Vector3, type Group, type MeshStandardMaterial } from 'three'
import { cell, isPaused, spendEnergy, useProgress } from '../game/store'
import { CellBody } from './CellBody'
import { useHeldKeys } from './useHeldKeys'

const SPEED = 4
const STARVED_FACTOR = 0.3
const TURN_RATE = 2
const CHASE_OFFSET = new Vector3(0, 2.2, 7)
const BUILDER_OFFSET = new Vector3(3.6, 1.6, 3.6)
const UP = new Vector3(0, 1, 0)
const DIM = new Color('#5a3a2e')
const LIT = new Color('#ffb347')

/** The player's cell. Its core brightens while the food scent is getting stronger. */
export function Microbe() {
  const body = useRef<RapierRigidBody>(null)
  const model = useRef<Group>(null)
  const tail = useRef<Group>(null)
  const core = useRef<MeshStandardMaterial>(null)
  const yaw = useRef(0)
  const cameraTarget = useMemo(() => new Vector3(), [])
  const held = useHeldKeys()
  const { genome, hasPartner } = useProgress()

  useFrame(({ camera }, rawDelta) => {
    if (!body.current || !model.current || !tail.current || !core.current) return
    const delta = Math.min(rawDelta, 0.1)
    const paused = isPaused()
    let swimming = false

    if (!paused) {
      const { speed, turning } = cell.traits
      const pressed = (...codes: string[]) => (codes.some((code) => held.has(code)) ? 1 : 0)
      yaw.current += (pressed('KeyA', 'ArrowLeft') - pressed('KeyD', 'ArrowRight')) * TURN_RATE * turning * delta
      const forward = pressed('KeyW', 'ArrowUp')
      const rise = pressed('Space') - pressed('ShiftLeft', 'ShiftRight')
      swimming = forward !== 0 || rise !== 0

      // Water is effectively thick at this scale, so velocity follows input with no coasting.
      const velocity = SPEED * speed * (cell.energy > 0 ? 1 : STARVED_FACTOR)
      body.current.setLinvel(
        {
          x: -Math.sin(yaw.current) * forward * velocity,
          y: rise * velocity * 0.6,
          z: -Math.cos(yaw.current) * forward * velocity,
        },
        true,
      )
      spendEnergy(swimming, delta)
    }

    cell.position.copy(body.current.translation())
    model.current.rotation.y = yaw.current
    tail.current.rotation.z += (swimming ? 22 : 1.5) * delta
    const glow = Math.max(0, cell.scentTrend)
    core.current.emissive.lerpColors(DIM, LIT, glow)
    core.current.emissiveIntensity = 0.4 + glow * 3

    cameraTarget
      .copy(paused ? BUILDER_OFFSET : CHASE_OFFSET)
      .applyAxisAngle(UP, yaw.current)
      .add(cell.position)
    camera.position.lerp(cameraTarget, 1 - Math.exp(-8 * delta))
    camera.lookAt(cell.position)
  })

  return (
    <RigidBody ref={body} colliders={false} lockRotations>
      <BallCollider args={[0.65]} />
      <group ref={model}>
        <CellBody genome={genome} hasPartner={hasPartner} tailRef={tail} coreRef={core} />
      </group>
    </RigidBody>
  )
}
