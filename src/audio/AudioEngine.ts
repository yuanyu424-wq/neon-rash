// Procedural Web Audio engine — no audio files required.

export class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null

  private engOsc: OscillatorNode | null = null
  private engSub: OscillatorNode | null = null
  private engFilter: BiquadFilterNode | null = null
  private engGain: GainNode | null = null
  private nitroGain: GainNode | null = null

  /** Must be called from a user gesture to satisfy autoplay policies. */
  init() {
    if (this.ctx) {
      this.ctx.resume()
      return
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.5
    this.master.connect(this.ctx.destination)

    // shared noise buffer
    const len = this.ctx.sampleRate * 1
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    this.buildEngine()
  }

  private buildEngine() {
    if (!this.ctx || !this.master) return
    this.engGain = this.ctx.createGain()
    this.engGain.gain.value = 0.0
    this.engFilter = this.ctx.createBiquadFilter()
    this.engFilter.type = 'lowpass'
    this.engFilter.frequency.value = 400

    this.engOsc = this.ctx.createOscillator()
    this.engOsc.type = 'sawtooth'
    this.engOsc.frequency.value = 60
    this.engSub = this.ctx.createOscillator()
    this.engSub.type = 'square'
    this.engSub.frequency.value = 30

    const subGain = this.ctx.createGain()
    subGain.gain.value = 0.5

    this.engOsc.connect(this.engFilter)
    this.engSub.connect(subGain)
    subGain.connect(this.engFilter)
    this.engFilter.connect(this.engGain)
    this.engGain.connect(this.master)

    // nitro noise layer
    this.nitroGain = this.ctx.createGain()
    this.nitroGain.gain.value = 0
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuf!
    src.loop = true
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1200
    bp.Q.value = 0.6
    src.connect(bp)
    bp.connect(this.nitroGain)
    this.nitroGain.connect(this.master)
    src.start()

    this.engOsc.start()
    this.engSub.start()
  }

  /** Continuously update the engine pitch/timbre. speedNorm in 0..1. */
  setEngine(speedNorm: number, nitro: boolean) {
    if (!this.ctx || !this.engOsc || !this.engSub || !this.engFilter || !this.engGain) return
    const t = this.ctx.currentTime
    const f = 50 + speedNorm * 190
    this.engOsc.frequency.setTargetAtTime(f, t, 0.05)
    this.engSub.frequency.setTargetAtTime(f * 0.5, t, 0.05)
    this.engFilter.frequency.setTargetAtTime(250 + speedNorm * 1400, t, 0.05)
    const g = 0.02 + speedNorm * 0.07
    this.engGain.gain.setTargetAtTime(g, t, 0.08)
    if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(nitro ? 0.08 : 0, t, 0.06)
  }

  private noise(opts: {
    dur: number
    type?: BiquadFilterType
    freq?: number
    freqEnd?: number
    q?: number
    gain?: number
    attack?: number
  }) {
    if (!this.ctx || !this.master || !this.noiseBuf) return
    const t = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const f = this.ctx.createBiquadFilter()
    f.type = opts.type ?? 'bandpass'
    f.frequency.setValueAtTime(opts.freq ?? 1000, t)
    if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd!), t + opts.dur)
    f.Q.value = opts.q ?? 0.8
    const g = this.ctx.createGain()
    const peak = opts.gain ?? 0.3
    const atk = opts.attack ?? 0.005
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur)
    src.connect(f)
    f.connect(g)
    g.connect(this.master)
    src.start(t)
    src.stop(t + opts.dur + 0.05)
  }

  private tone(opts: { freq: number; freqEnd?: number; dur: number; type?: OscillatorType; gain?: number; delay?: number }) {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime + (opts.delay ?? 0)
    const o = this.ctx.createOscillator()
    o.type = opts.type ?? 'sine'
    o.frequency.setValueAtTime(opts.freq, t)
    if (opts.freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + opts.dur)
    const g = this.ctx.createGain()
    const peak = opts.gain ?? 0.2
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur)
    o.connect(g)
    g.connect(this.master)
    o.start(t)
    o.stop(t + opts.dur + 0.05)
  }

  whoosh() {
    this.noise({ dur: 0.22, type: 'bandpass', freq: 2400, freqEnd: 400, q: 1.4, gain: 0.35 })
  }

  hit() {
    this.noise({ dur: 0.12, type: 'lowpass', freq: 1800, gain: 0.4 })
    this.tone({ freq: 220, freqEnd: 90, dur: 0.14, type: 'square', gain: 0.22 })
    this.tone({ freq: 1400, freqEnd: 800, dur: 0.08, type: 'triangle', gain: 0.12 })
  }

  enemySwing() {
    this.noise({ dur: 0.3, type: 'bandpass', freq: 600, freqEnd: 1500, q: 1, gain: 0.16 })
  }

  explosion() {
    this.noise({ dur: 0.7, type: 'lowpass', freq: 3200, freqEnd: 120, q: 0.4, gain: 0.6 })
    this.tone({ freq: 130, freqEnd: 34, dur: 0.65, type: 'sine', gain: 0.5 })
    this.tone({ freq: 60, freqEnd: 25, dur: 0.8, type: 'triangle', gain: 0.3 })
  }

  shockwave() {
    this.noise({ dur: 0.5, type: 'lowpass', freq: 900, freqEnd: 80, q: 0.6, gain: 0.5 })
    this.tone({ freq: 320, freqEnd: 60, dur: 0.45, type: 'sawtooth', gain: 0.28 })
  }

  waveClear() {
    this.tone({ freq: 440, dur: 0.14, type: 'square', gain: 0.16 })
    this.tone({ freq: 660, dur: 0.14, type: 'square', gain: 0.16, delay: 0.13 })
    this.tone({ freq: 880, dur: 0.26, type: 'square', gain: 0.18, delay: 0.26 })
  }

  gameOver() {
    this.tone({ freq: 400, freqEnd: 60, dur: 0.9, type: 'sawtooth', gain: 0.3 })
    this.noise({ dur: 0.8, type: 'lowpass', freq: 1200, freqEnd: 90, q: 0.5, gain: 0.3 })
  }
}
