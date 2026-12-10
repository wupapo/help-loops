// Tiny Web Audio synth. No audio files, nothing to download at the venue.

const KEY = 'hapi-sound'
let ctx: AudioContext | null = null
let pendingChime = false
let pendingUntil = 0

export function soundOn() {
  return localStorage.getItem(KEY) !== 'off'
}
export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
}

function ac() {
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  return ctx
}

function tone(
  a: AudioContext,
  out: AudioNode,
  freq: number,
  start: number,
  dur: number,
  peak: number,
  type: OscillatorType = 'sine',
  attack = 0.02,
) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(peak, start + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.connect(g).connect(out)
  o.start(start)
  o.stop(start + dur + 0.05)
}

/** Warm "power on" chord: a slow swell that rings out. */
function playChime(a: AudioContext) {
  const t = a.currentTime + 0.02
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(900, t)
  lp.frequency.exponentialRampToValueAtTime(3200, t + 0.5)
  const master = a.createGain()
  master.gain.value = 0.9
  // Soft echo for space.
  const delay = a.createDelay()
  delay.delayTime.value = 0.18
  const fb = a.createGain()
  fb.gain.value = 0.25
  lp.connect(master)
  lp.connect(delay)
  delay.connect(fb).connect(delay)
  delay.connect(master)
  master.connect(a.destination)

  const notes = [130.81, 196.0, 261.63, 329.63, 392.0, 587.33] // C3 G3 C4 E4 G4 D5
  notes.forEach((f, i) => {
    const s = t + i * 0.012
    tone(a, lp, f, s, 2.8, 0.09 - i * 0.008, 'sine', 0.06)
    tone(a, lp, f * 1.003, s, 2.4, 0.03, 'triangle', 0.08)
  })
}

async function ready(): Promise<AudioContext | null> {
  if (!soundOn()) return null
  const a = ac()
  if (!a) return null
  if (a.state !== 'running') {
    try {
      await a.resume()
    } catch {
      /* needs a tap */
    }
  }
  return a.state === 'running' ? a : null
}

/** Try to play now. Browsers may block sound until the first tap: then play on that tap. */
export async function chime() {
  const a = await ready()
  if (a) return playChime(a)
  pendingChime = true
  pendingUntil = Date.now() + 10_000
}

/** Call from any pointerdown: unlocks audio, plays a waiting chime. */
export async function unlockAudio() {
  if (!pendingChime) return
  pendingChime = false
  if (Date.now() > pendingUntil) return
  const a = await ready()
  if (a) playChime(a)
}

export async function tap() {
  const a = await ready()
  if (!a) return
  const t = a.currentTime
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.setValueAtTime(520, t)
  o.frequency.exponentialRampToValueAtTime(880, t + 0.06)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + 0.15)
}

/** Three rising notes: a loop just appeared. */
export async function loopFound() {
  const a = await ready()
  if (!a) return
  const t = a.currentTime
  ;[523.25, 659.25, 783.99].forEach((f, i) => tone(a, a.destination, f, t + i * 0.11, 0.6, 0.07))
}

/** Bright arpeggio: all three are in. */
export async function unlocked() {
  const a = await ready()
  if (!a) return
  const t = a.currentTime
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(a, a.destination, f, t + i * 0.09, 0.9, 0.07))
  tone(a, a.destination, 261.63, t, 1.4, 0.05, 'triangle')
}
