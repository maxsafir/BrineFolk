import { useMemo, type Ref } from 'react'
import { CatmullRomCurve3, Vector3, type Group, type MeshStandardMaterial } from 'three'
import type { Genome } from '../game/genes'

function tailCurve(length: number) {
  const points = Array.from({ length: 40 }, (_, i) => {
    const t = i / 39
    const radius = 0.22 * Math.min(1, t * 4)
    const angle = t * length * 8
    return new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, t * length)
  })
  return new CatmullRomCurve3(points)
}

/** Evenly spread directions over a sphere. */
function spread(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2
    const ring = Math.sqrt(1 - y * y)
    const angle = i * Math.PI * (3 - Math.sqrt(5))
    return new Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring)
  })
}

const SPOTS = spread(26)
const THREADS = spread(34)
const FORWARD = new Vector3(0, 1, 0)

interface Props {
  genome: Genome
  hasPartner: boolean
  tailRef: Ref<Group>
  coreRef: Ref<MeshStandardMaterial>
}

/** Draws the cell from its genes, so every change can be seen on the body. */
export function CellBody({ genome, hasPartner, tailRef, coreRef }: Props) {
  const size = useMemo(() => {
    if (genome.shape === 'long-thread') return new Vector3(0.48, 0.45, 1.5)
    if (genome.shape === 'round-body') return new Vector3(0.7, 0.7, 0.7)
    return new Vector3(0.6, 0.55, 0.85)
  }, [genome.shape])
  const curve = useMemo(() => tailCurve(genome.tail === 'short-tail' ? 0.9 : 2.2), [genome.tail])
  const tails = genome.tail === 'tail-bundle' ? [0, 1, 2, 3] : [0]
  const sensors = { 'extra-sensors': 11, 'fewer-sensors': 2 }[genome.sensors as string] ?? 5

  return (
    <>
      <mesh scale={size}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial color="#f0a58f" transparent opacity={0.35} roughness={0.2} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, -0.15]}>
        <sphereGeometry args={[0.24, 20, 14]} />
        <meshStandardMaterial ref={coreRef} color="#8a4b38" />
      </mesh>

      {Array.from({ length: sensors }, (_, i) => {
        const angle = i * 2.4
        const lean = 0.16 * Math.sqrt(i)
        const x = Math.cos(angle) * lean
        const y = Math.sin(angle) * lean
        return (
          <mesh key={i} position={[x * size.x * 1.6, y * size.y * 1.6, -size.z * Math.sqrt(1 - Math.min(0.9, (x * x + y * y) * 2.56))]}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#9fd8ff" emissive="#3d8fd0" emissiveIntensity={0.7} />
          </mesh>
        )
      })}

      {genome.coat === 'thick-coat' && (
        <mesh scale={[size.x + 0.28, size.y + 0.28, size.z + 0.28]}>
          <sphereGeometry args={[1, 32, 20]} />
          <meshStandardMaterial color="#c9b6ff" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      )}
      {genome.coat === 'sticky-threads' &&
        THREADS.map((direction, i) => (
          <group
            key={i}
            position={direction.clone().multiply(size)}
            onUpdate={(self) => self.quaternion.setFromUnitVectors(FORWARD, direction)}
          >
            <mesh position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.008, 0.016, 0.44, 4]} />
              <meshStandardMaterial color="#c9b6ff" />
            </mesh>
          </group>
        ))}

      {genome.feeding === 'hungry-pumps' &&
        [-1, 1].flatMap((side) =>
          [-0.45, 0, 0.45].map((z) => (
            <mesh
              key={`${side},${z}`}
              position={[side * size.x * Math.sqrt(1 - z * z), 0, z * size.z]}
              rotation={[0, Math.PI / 2, 0]}
            >
              <torusGeometry args={[0.1, 0.035, 8, 16]} />
              <meshStandardMaterial color="#f7dc7a" emissive="#c98d1e" emissiveIntensity={0.5} />
            </mesh>
          )),
        )}

      {genome.power === 'light-catcher' &&
        SPOTS.map((direction, i) => (
          <mesh key={i} position={direction.clone().multiply(size).multiplyScalar(0.96)}>
            <sphereGeometry args={[0.05, 8, 6]} />
            <meshStandardMaterial color="#ff7fb0" emissive="#d43f7d" emissiveIntensity={0.8} />
          </mesh>
        ))}

      {hasPartner && (
        <mesh position={[0.12, -0.05, 0.38]} scale={[1, 0.8, 1.3]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color="#6fd08c" emissive="#2f9e5b" emissiveIntensity={0.9} />
        </mesh>
      )}

      <group ref={tailRef} position={[0, 0, size.z * 0.9]}>
        {tails.map((i) => (
          <mesh key={i} rotation={[0, 0, (i / tails.length) * Math.PI * 2]}>
            <tubeGeometry args={[curve, 80, 0.035, 6]} />
            <meshStandardMaterial color="#f6cdbd" />
          </mesh>
        ))}
      </group>
    </>
  )
}
