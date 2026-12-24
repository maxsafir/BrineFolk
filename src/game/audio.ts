import { getSettings } from './settings'
import { getGame, setGame } from './store'

/**
 * All sound is made here from plain oscillators and noise. There are no audio
 * files. Everything runs through one master volume, so muting is instant.
 */
interface Desk {
  ctx: AudioContext
  master: GainNode
  effects: GainNode
  music: GainNode
}

let desk: Desk | null = null
const LOUD = 0.85

/** Must be called from a click or key press, or the browser keeps it silent. */
export function startAudio() {
  if (!desk) {
    const ctx = new AudioContext()
    const master = ctx.createGain()
    const squash = ctx.createDynamicsCompressor()
    master.gain.value = getGame().muted ? 0 : LOUD
    master.connect(squash).connect(ctx.destination)

    const echo = ctx.createConvolver()
    echo.buffer = roomEcho(ctx)
    const wet = ctx.createGain()
    wet.gain.value = 0.5
    echo.connect(wet).connect(master)

    const effects = ctx.createGain()
    effects.gain.value = getSettings().effects
    effects.connect(master)
    effects.connect(echo)
    const music = ctx.createGain()
    music.gain.value = getSettings().music * 0.9
    music.connect(master)
    music.connect(echo)
    desk = { ctx, master, effects, music }
    playMusic()
  }
  // Browsers pause audio when a tab sleeps, so wake it on every call.
  if (desk.ctx.state !== 'running') void desk.ctx.resume()
}

export function applyMute() {
  if (!desk) return
  const { ctx, master } = desk
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setTargetAtTime(getGame().muted ? 0 : LOUD, ctx.currentTime, 0.02)
}

export function applyVolume() {
  if (!desk) return
  desk.effects.gain.setTargetAtTime(getSettings().effects, desk.ctx.currentTime, 0.02)
  desk.music.gain.setTargetAtTime(getSettings().music * 0.9, desk.ctx.currentTime, 0.02)
}

/** For the sound button. It also starts the sound if nothing has yet. */
export function toggleSound() {
  setGame({ muted: !getGame().muted })
  startAudio()
  applyMute()
  play('place')
}

/** What a listener would hear now, from 0 to 1. Used by tests. */
export const loudness = () => (desk && desk.ctx.state === 'running' ? desk.master.gain.value : 0)

function roomEcho(ctx: AudioContext) {
  const seconds = 2.4
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  }
  return buffer
}

/** Each layer has its own notes, speed and voice, getting lighter on the way up. */
const MOODS: { root: number; scale: number[]; beat: number; voice: OscillatorType; busy: number }[] = [
  { root: 98, scale: [0, 3, 5, 7, 10], beat: 0.62, voice: 'triangle', busy: 0.4 },
  { root: 116.5, scale: [0, 2, 3, 7, 9], beat: 0.5, voice: 'sine', busy: 0.6 },
  { root: 130.8, scale: [0, 2, 5, 7, 9], beat: 0.42, voice: 'triangle', busy: 0.62 },
  { root: 146.8, scale: [0, 2, 4, 7, 11], beat: 0.34, voice: 'triangle', busy: 0.68 },
  { root: 174.6, scale: [0, 2, 4, 7, 9], beat: 0.38, voice: 'sine', busy: 0.72 },
]

const pitch = (root: number, scale: number[], step: number) =>
  root * 2 ** ((scale[((step % scale.length) + scale.length) % scale.length] + 12 * Math.floor(step / scale.length)) / 12)

function voice(to: AudioNode, frequency: number, start: number, seconds: number, volume: number, type: OscillatorType, attack = 0.01) {
  const { ctx } = desk!
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  osc.connect(gain).connect(to)
  osc.start(start)
  osc.stop(start + seconds + 0.05)
}

/** One soft tap of filtered noise. */
function tap(start: number, frequency: number, seconds: number, volume: number) {
  const { ctx, music } = desk!
  hiss ??= (() => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  })()
  const source = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  source.buffer = hiss
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  source.connect(filter).connect(gain).connect(music)
  source.start(start)
  source.stop(start + seconds)
}
let hiss: AudioBuffer | null = null

/** Which half beats the bass plays, and which step of the chord. */
const BASS = [0, null, null, 0, null, 2, null, 4]

/** A small beat under the tune. It fills out as bites follow each other, and opens up in a feast. */
function groove(at: number, beat: number, mood: (typeof MOODS)[number], chord: number) {
  const { joy } = tension
  const half = mood.beat / 2
  for (const k of [0, 1]) {
    const i = (beat % 4) * 2 + k
    const step = BASS[i]
    // The second half of each beat comes a little late, so it swings.
    const when = at + k * half * 1.14
    if (step !== null) voice(desk!.music, pitch(mood.root / 2, mood.scale, chord + step), when, 0.34, 0.24 + joy * 0.08, 'triangle', 0.012)
    if (k || joy > 0.3) tap(when, 5200, 0.05, k ? 0.1 + joy * 0.1 : 0.06)
    if (joy > 0.55) voice(desk!.music, pitch(mood.root * 4, mood.scale, chord + [0, 2, 4, 5, 4, 2, 5, 7][i]), when, 0.22, 0.035 + joy * 0.03, 'triangle')
  }
  if (joy > 0.15 && beat % 2 === 0) voice(desk!.music, 54, at, 0.2, 0.2 + joy * 0.28, 'sine', 0.006)
  if (beat % 2 === 1) tap(at, 1500, 0.11, 0.09 + joy * 0.2)
}

/** Writes the tune a moment ahead: a slow chord, a soft pulse and a wandering melody. */
function playMusic() {
  let next = desk!.ctx.currentTime + 0.1
  let beat = 0
  let step = 7
  const write = () => {
    const { ctx, music } = desk!
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + 0.5) {
      const mood = MOODS[getGame().layer]
      const chord = [0, 3, 1, 4][Math.floor(beat / 16) % 4]
      if (beat % 16 === 0) {
        for (const note of [0, 2, 4]) voice(music, pitch(mood.root, mood.scale, chord + note + 5), next, mood.beat * 17, 0.07, mood.voice, mood.beat * 4)
      }
      if (beat % 4 === 0) voice(music, pitch(mood.root, mood.scale, chord), next, mood.beat * 3, 0.2, 'triangle', 0.03)
      if (tension.level > 0 && getGame().mode === 'play') {
        voice(music, beat % 2 ? 62 : 49, next, 0.26, 0.5 * tension.level, 'sine', 0.008)
        if (tension.level > 0.8 && beat % 2 === 0) voice(music, pitch(mood.root, mood.scale, chord) * 1.06, next + mood.beat / 2, 0.3, 0.09, 'sawtooth')
      }
      if (getGame().mode === 'play') groove(next, beat, mood, chord)
      if (Math.random() < mood.busy) {
        step = Math.max(8, Math.min(18, step + Math.floor(Math.random() * 5) - 2))
        voice(music, pitch(mood.root, mood.scale, step), next, 0.9, beat % 4 === 0 ? 0.1 : 0.06, 'sine')
      }
      beat++
      next += mood.beat
    }
  }
  write()
  setInterval(write, 150)
}

function sweep(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0) {
  if (!desk) return
  const { ctx, effects } = desk
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  osc.connect(gain).connect(effects)
  osc.start(start)
  osc.stop(start + seconds)
}

/** A burst of filtered noise, for water and impacts. */
function splash(frequency: number, seconds: number, volume: number) {
  if (!desk) return
  const { ctx, effects } = desk
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  source.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(effects)
  source.start()
}

/** How hunted the player is, and how well they are eating, from 0 to 1. The music leans in with drums for both. */
export const tension = { level: 0, joy: 0 }

let streak = 0
let lastBite = 0

const SOUNDS = {
  /** Climbs the scale while you keep eating quickly. */
  eat: () => {
    const now = performance.now()
    streak = now - lastBite < 900 ? Math.min(14, streak + 1) : 0
    lastBite = now
    const mood = MOODS[getGame().layer]
    const note = pitch(mood.root * 4, mood.scale, streak)
    sweep(note * 0.7, note, 0.13, 0.32)
    sweep(note * 2, note * 2, 0.08, 0.08)
  },
  /** A hunter is about to lunge. */
  warn: () => [0, 1].forEach((i) => sweep(330 - i * 40, 250 - i * 30, 0.13, 0.3, 'square', i * 0.15)),
  bite: () => {
    sweep(190, 60, 0.16, 0.4, 'sawtooth')
    splash(900, 0.1, 0.5)
  },
  hurt: () => {
    sweep(280, 70, 0.32, 0.34, 'square')
    splash(300, 0.25, 0.8)
  },
  dash: () => {
    splash(1300, 0.28, 0.7)
    sweep(170, 560, 0.2, 0.16, 'triangle')
  },
  sting: () => sweep(1500, 180, 0.2, 0.22, 'square'),
  cloud: () => {
    splash(420, 0.7, 1)
    sweep(120, 60, 0.5, 0.3)
  },
  spark: () => [0, 1, 2, 3].forEach((i) => sweep(900 + i * 420, 1500 + i * 420, 0.14, 0.14, 'sine', i * 0.04)),
  tide: () => [0, 1, 2].forEach((i) => sweep(220 * 1.5 ** i, 225 * 1.5 ** i, 1.1, 0.16, 'triangle', i * 0.18)),
  offer: () => [660, 880, 1100].forEach((f, i) => sweep(f, f * 1.02, 0.35, 0.16, 'sine', i * 0.12)),
  deed: () => [392, 523, 659, 784].forEach((f, i) => sweep(f, f, 0.3, 0.2, 'triangle', i * 0.07)),
  turn: () => {
    splash(500, 1.2, 0.6)
    ;[131, 196, 262, 330, 392].forEach((f, i) => sweep(f, f, 1.4, 0.18, 'triangle', i * 0.06))
  },
  call: () => [0, 1].forEach((i) => sweep(520 + i * 180, 700 + i * 160, 0.2, 0.2, 'sine', i * 0.11)),
  /** Each answer in a duet lands one note higher. */
  answer: (n = 1) => [0, 1].forEach((i) => sweep(520 * 1.25 ** n, 660 * 1.25 ** n, 0.24, 0.22, 'triangle', i * 0.12)),
  friend: () => [523, 659, 880, 1047].forEach((f, i) => sweep(f, f * 1.03, 0.5, 0.18, 'sine', i * 0.13)),
  growl: () => {
    sweep(90, 46, 0.8, 0.42, 'sawtooth')
    splash(160, 0.7, 0.8)
  },
  rumble: () => {
    sweep(38, 58, 3.6, 0.55, 'triangle')
    sweep(55, 41, 4.2, 0.3, 'sawtooth')
    splash(90, 3, 1)
  },
  divide: () => {
    sweep(180, 520, 0.4, 0.28, 'sine')
    sweep(180, 390, 0.5, 0.24, 'sine', 0.12)
    splash(900, 0.3, 0.6)
  },
  /** Loose DNA, soaked up. */
  bit: () => {
    const f = 1200 + Math.random() * 500
    sweep(f, f * 1.5, 0.09, 0.1, 'triangle')
  },
  /** A cyst gives way a little more each time. */
  crack: (n = 1) => {
    splash(1500 + n * 500, 0.09, 0.9)
    sweep(150 + n * 60, 60, 0.16, 0.4, 'square')
  },
  open: () => {
    splash(2400, 0.4, 0.8)
    ;[392, 494, 587, 784].forEach((f, i) => sweep(f, f * 1.02, 0.5, 0.18, 'triangle', 0.05 + i * 0.06))
  },
  spurt: () => {
    splash(500, 0.9, 0.9)
    sweep(70, 220, 0.7, 0.5, 'sawtooth')
    ;[262, 392, 523, 784].forEach((f, i) => sweep(f, f * 1.01, 0.8, 0.2, 'triangle', 0.18 + i * 0.09))
  },
  feast: () => [330, 415, 494, 659, 831, 988].forEach((f, i) => sweep(f, f * 1.04, 0.28, 0.2, 'triangle', i * 0.05)),
  scan: () => [0, 1].forEach((i) => sweep(1050 + i * 520, 1060 + i * 520, 0.12, 0.17, 'sine', i * 0.1)),
  place: () => {
    sweep(300, 640, 0.09, 0.32, 'triangle')
    splash(2000, 0.04, 0.3)
  },
  remove: () => sweep(420, 170, 0.13, 0.25, 'triangle'),
  tick: () => sweep(720, 740, 0.035, 0.12),
  gene: () => [523, 659, 784, 1047, 1319].forEach((f, i) => sweep(f, f, 0.4, 0.2, 'triangle', i * 0.08)),
  rise: () => {
    splash(700, 1.8, 0.8)
    ;[196, 294, 392, 494, 587, 784, 988].forEach((f, i) => sweep(f, f * 1.01, 1.2, 0.18, 'triangle', i * 0.2))
  },
}

export const play = (name: keyof typeof SOUNDS, n?: number) => {
  if (!getGame().muted) SOUNDS[name](n)
}
