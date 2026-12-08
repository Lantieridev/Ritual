/**
 * Generated ambient bed for the Wrapped stories (Web Audio, no audio file, so
 * nothing to license). It never starts by itself: the caller must run `start`
 * from a user gesture, which is what browsers require to play sound.
 */

export interface AmbientPlayer {
  readonly playing: boolean
  start(): Promise<void>
  stop(): void
  dispose(): void
}

interface AudioContextLike {
  readonly currentTime: number
  readonly destination: unknown
  state: string
  resume(): Promise<void>
  suspend(): Promise<void>
  close(): Promise<void>
  createGain(): GainLike
  createOscillator(): OscillatorLike
  createBiquadFilter(): FilterLike
}
interface ParamLike {
  value: number
  setValueAtTime(v: number, t: number): unknown
  linearRampToValueAtTime(v: number, t: number): unknown
  cancelScheduledValues(t: number): unknown
}
interface NodeLike { connect(n: unknown): unknown }
interface GainLike extends NodeLike { gain: ParamLike }
interface FilterLike extends NodeLike { type: string; frequency: ParamLike }
interface OscillatorLike extends NodeLike { type: string; frequency: ParamLike; detune: ParamLike; start(): void; stop(): void }

export type AudioContextFactory = () => AudioContextLike | null

/** A minor-ninth pad (A2 E3 B3 C4 E4) with slow detuned beating. */
const PAD_HZ = [110, 164.81, 246.94, 261.63, 329.63]
const MASTER_LEVEL = 0.12
const FADE_S = 1.2

export function createAmbientPlayer(createContext: AudioContextFactory): AmbientPlayer {
  let ctx: AudioContextLike | null = null
  let master: GainLike | null = null
  let oscillators: OscillatorLike[] = []
  let playing = false

  function build(c: AudioContextLike) {
    master = c.createGain()
    master.gain.value = 0
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 900
    filter.connect(master)
    master.connect(c.destination)

    const lfo = c.createOscillator()
    lfo.frequency.value = 0.07
    const lfoDepth = c.createGain()
    lfoDepth.gain.value = 380
    lfo.connect(lfoDepth)
    lfoDepth.connect(filter.frequency)
    lfo.start()
    oscillators.push(lfo)

    PAD_HZ.forEach((hz, i) => {
      for (const detune of [-6, 6]) {
        const osc = c.createOscillator()
        osc.type = i % 2 === 0 ? 'sine' : 'triangle'
        osc.frequency.value = hz
        osc.detune.value = detune
        const voice = c.createGain()
        voice.gain.value = 0.16 / (1 + i * 0.25)
        osc.connect(voice)
        voice.connect(filter)
        osc.start()
        oscillators.push(osc)
      }
    })
  }

  function fadeTo(level: number) {
    if (!ctx || !master) return
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.linearRampToValueAtTime(level, now + FADE_S)
  }

  return {
    get playing() {
      return playing
    },
    async start() {
      if (playing) return
      if (!ctx) {
        ctx = createContext()
        if (!ctx) return
        build(ctx)
      }
      await ctx.resume()
      playing = true
      fadeTo(MASTER_LEVEL)
    },
    stop() {
      if (!playing || !ctx) return
      playing = false
      fadeTo(0)
      const c = ctx
      setTimeout(() => {
        if (!playing && c.state === 'running') void c.suspend()
      }, FADE_S * 1000 + 100)
    },
    dispose() {
      playing = false
      for (const osc of oscillators) {
        try { osc.stop() } catch { /* already stopped */ }
      }
      oscillators = []
      if (ctx) void ctx.close()
      ctx = null
      master = null
    },
  }
}

/** Browser factory; `null` where Web Audio does not exist. */
export function browserAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return Ctor ? (new Ctor() as unknown as AudioContextLike) : null
}
