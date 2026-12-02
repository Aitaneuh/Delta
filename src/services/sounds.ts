/**
 * Game sounds, synthesized with the Web Audio API: no audio files to load or license.
 * Pieces sound like wood on a board (a sharp click of filtered noise over a short, falling
 * thump); the start and end of a game are soft marimba-like chimes. Muting is remembered.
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

// ---- Building blocks ----

/** Where every sound goes: a master volume, then a compressor so stacked sounds never clip. */
function output(ctx: BaseAudioContext): AudioNode {
  const master = ctx.createGain()
  master.gain.value = 0.9
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -10
  compressor.ratio.value = 4
  compressor.attack.value = 0.001
  compressor.release.value = 0.1
  master.connect(compressor).connect(ctx.destination)
  return master
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, buffer)
  }
  return buffer
}

/**
 * The click of wood on wood: a burst of noise through a resonant band-pass, with an instant
 * attack and a very fast exponential decay. `pitch` sets how hard or hollow the wood sounds.
 */
function click(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  { pitch = 2000, resonance = 4, volume = 4.5, decay = 0.018 } = {},
) {
  const source = ctx.createBufferSource()
  source.buffer = noise(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = pitch
  band.Q.value = resonance
  const high = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = 500
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, at)
  gain.gain.setTargetAtTime(0.0001, at, decay / 3)
  source.connect(band).connect(high).connect(gain).connect(out)
  source.start(at)
  source.stop(at + decay * 4)
}

/** The body of a piece landing: a sine that drops quickly in pitch and dies away. */
function thump(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  { from = 220, to = 90, volume = 1.2, decay = 0.05 } = {},
) {
  const oscillator = ctx.createOscillator()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(from, at)
  oscillator.frequency.exponentialRampToValueAtTime(to, at + decay)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.002)
  gain.gain.setTargetAtTime(0.0001, at + 0.002, decay / 3)
  oscillator.connect(gain).connect(out)
  oscillator.start(at)
  oscillator.stop(at + decay * 3)
}

/**
 * A soft marimba-like note: a fundamental with a quieter fourth harmonic, a quick attack and
 * a long exponential fade. Warmer than a plain tone, closer to a notification chime.
 */
function chime(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  frequency: number,
  { volume = 0.22, decay = 0.55 } = {},
) {
  for (const [ratio, share, length] of [
    [1, 1, decay],
    [4, 0.22, decay / 4],
    [10, 0.06, decay / 10],
  ] as const) {
    const oscillator = ctx.createOscillator()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency * ratio
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(volume * share, at + 0.004)
    gain.gain.setTargetAtTime(0.0001, at + 0.004, length / 4)
    oscillator.connect(gain).connect(out)
    oscillator.start(at)
    oscillator.stop(at + length * 1.6)
  }
}

// ---- The sounds ----

/** Schedules a sound on any audio context, starting now. Also used to render them offline. */
export function renderSound(ctx: BaseAudioContext, sound: GameSound) {
  const out = output(ctx)
  const t = ctx.currentTime + 0.005
  switch (sound) {
    case 'move':
      thump(ctx, out, t)
      click(ctx, out, t, { pitch: 2100 })
      break
    case 'capture':
      // Louder and deeper, with a second knock: the taken piece being swept off
      thump(ctx, out, t, { from: 170, to: 70, volume: 1.2, decay: 0.07 })
      click(ctx, out, t, { pitch: 1400, resonance: 3, volume: 3.6, decay: 0.026 })
      click(ctx, out, t + 0.035, { pitch: 2600, resonance: 5, volume: 1.6, decay: 0.016 })
      break
    case 'check':
      thump(ctx, out, t)
      click(ctx, out, t, { pitch: 2100 })
      click(ctx, out, t + 0.06, { pitch: 4200, resonance: 12, volume: 2.2, decay: 0.012 })
      break
    case 'start':
      chime(ctx, out, t, 587.33) // D5
      chime(ctx, out, t + 0.11, 880) // A5
      break
    case 'win':
      chime(ctx, out, t, 523.25) // C5
      chime(ctx, out, t + 0.1, 659.25) // E5
      chime(ctx, out, t + 0.2, 783.99, { decay: 0.9 }) // G5
      break
    case 'loss':
      chime(ctx, out, t, 587.33) // D5
      chime(ctx, out, t + 0.13, 440, { decay: 0.9 }) // A4
      break
    case 'draw':
      chime(ctx, out, t, 659.25) // E5
      chime(ctx, out, t + 0.13, 659.25, { decay: 0.8 })
      break
  }
}

let context: AudioContext | null = null

export function playSound(sound: GameSound) {
  if (!soundEnabled.value || typeof window === 'undefined' || !('AudioContext' in window)) return
  context ??= new AudioContext()
  // Browsers start the context suspended until the page has been clicked
  if (context.state === 'suspended') void context.resume()
  renderSound(context, sound)
}

/** The sound for a move, from its SAN: "Nxe5" is a capture, "Qh5+" a check. */
export function moveSound(san: string): GameSound {
  if (san.includes('+') || san.includes('#')) return 'check'
  if (san.includes('x')) return 'capture'
  return 'move'
}
