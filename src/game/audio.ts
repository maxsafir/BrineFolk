import { getGame } from './store'

/** All sound is made here from plain oscillators. There are no audio files. */
let context: AudioContext | null = null
let out: GainNode | null = null

export function startAudio() {
  if (context) return
  context = new AudioContext()
  out = context.createGain()
  out.gain.value = 0.5
  out.connect(context.destination)
  drone(context, out)
}

/** A slow pad: soft notes that swell one after another. */
function drone(ctx: AudioContext, to: AudioNode) {
  const notes = [110, 164.8, 220, 246.9, 329.6]
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 620
  filter.connect(to)
  const swell = () => {
    if (!getGame().muted && ctx.state === 'running') {
      const note = notes[Math.floor(Math.random() * notes.length)] * (1 + getGame().layer * 0.125)
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = note
      gain.gain.setValueAtTime(0, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 2.5)
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 7)
      osc.connect(gain).connect(filter)
      osc.start()
      osc.stop(ctx.currentTime + 7.1)
    }
    setTimeout(swell, 1700)
  }
  swell()
}

function tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0) {
  if (!context || !out || getGame().muted) return
  const start = context.currentTime + delay
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  osc.connect(gain).connect(out)
  osc.start(start)
  osc.stop(start + seconds)
}

const SOUNDS = {
  eat: () => tone(320 + Math.random() * 140, 760, 0.12, 0.2),
  bite: () => tone(190, 70, 0.14, 0.3, 'sawtooth'),
  hurt: () => tone(300, 90, 0.3, 0.3, 'square'),
  dash: () => tone(160, 520, 0.22, 0.14, 'triangle'),
  sting: () => tone(1400, 200, 0.18, 0.18, 'square'),
  place: () => tone(420, 640, 0.09, 0.25, 'triangle'),
  remove: () => tone(420, 180, 0.12, 0.2, 'triangle'),
  tick: () => tone(700, 720, 0.03, 0.07),
  gene: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 0.16, 'triangle', i * 0.08)),
  rise: () => [196, 294, 392, 494, 587, 784].forEach((f, i) => tone(f, f * 1.01, 1.1, 0.14, 'triangle', i * 0.22)),
}

export const play = (name: keyof typeof SOUNDS) => SOUNDS[name]()
