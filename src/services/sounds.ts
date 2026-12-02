/**
 * Game sounds, synthesized with the Web Audio API: no audio files to load or license.
 * Muting is remembered in this browser.
 */
import { ref, watch } from 'vue'

export type GameSound = 'move' | 'capture' | 'check' | 'start' | 'win' | 'loss' | 'draw'

const STORAGE_KEY = 'delta-sound'

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

/** Whether sounds play; shared by every board on the site. */
export const soundEnabled = ref(readEnabled())

watch(soundEnabled, (on) => {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Storage blocked: the choice lasts until the page is closed
  }
})

let context: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  // Browsers start the context suspended until the page has been clicked
  if (context.state === 'suspended') void context.resume()
  return context
}

/** A short tone that fades out, starting `delay` seconds from now. */
function tone(
  ctx: AudioContext,
  frequency: number,
  { delay = 0, duration = 0.12, volume = 0.2, type = 'triangle' as OscillatorType } = {},
) {
  const start = ctx.currentTime + delay
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

/** A short burst of filtered noise: the knock of a piece on wood. */
function knock(ctx: AudioContext, { frequency = 1800, volume = 0.35, duration = 0.05 } = {}) {
  const length = Math.ceil(ctx.sampleRate * duration)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = 1.2
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
}

export function playSound(sound: GameSound) {
  if (!soundEnabled.value) return
  const ctx = audio()
  if (!ctx) return
  switch (sound) {
    case 'move':
      knock(ctx)
      tone(ctx, 520, { duration: 0.06, volume: 0.08 })
      break
    case 'capture':
      knock(ctx, { frequency: 1100, volume: 0.5, duration: 0.08 })
      tone(ctx, 330, { duration: 0.1, volume: 0.12 })
      break
    case 'check':
      knock(ctx)
      tone(ctx, 880, { delay: 0.02, duration: 0.1, volume: 0.12, type: 'square' })
      tone(ctx, 660, { delay: 0.12, duration: 0.14, volume: 0.1, type: 'square' })
      break
    case 'start':
      tone(ctx, 523, { duration: 0.12 })
      tone(ctx, 784, { delay: 0.1, duration: 0.2 })
      break
    case 'win':
      tone(ctx, 523, { duration: 0.14 })
      tone(ctx, 659, { delay: 0.12, duration: 0.14 })
      tone(ctx, 784, { delay: 0.24, duration: 0.14 })
      tone(ctx, 1047, { delay: 0.36, duration: 0.35 })
      break
    case 'loss':
      tone(ctx, 494, { duration: 0.18 })
      tone(ctx, 440, { delay: 0.16, duration: 0.18 })
      tone(ctx, 349, { delay: 0.32, duration: 0.4 })
      break
    case 'draw':
      tone(ctx, 587, { duration: 0.18 })
      tone(ctx, 587, { delay: 0.2, duration: 0.3 })
      break
  }
}

/** The sound for a move, from its SAN: "Nxe5" is a capture, "Qh5+" a check. */
export function moveSound(san: string): GameSound {
  if (san.includes('+') || san.includes('#')) return 'check'
  if (san.includes('x')) return 'capture'
  return 'move'
}
