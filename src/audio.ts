import { firingRate } from './engine'
import type { Vehicle } from './vehicles'

export class Sound {
  enabled = true
  private audio?: AudioContext
  private volume?: GainNode
  private engine?: OscillatorNode
  private rumble?: OscillatorNode
  private throttle?: GainNode
  private filter?: BiquadFilterNode

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.audio) {
      // A sleeping or disconnected output can give WebKit a zero default
      // sample rate. Keep input and gameplay available even without audio.
      let audio: AudioContext
      try {
        audio = new AudioContext({ sampleRate: 48000 })
      } catch {
        return
      }
      if (!(audio.sampleRate > 0) || !Number.isFinite(audio.currentTime)) {
        void audio.close()
        return
      }
      this.audio = audio
      this.volume = audio.createGain()
      this.volume.gain.value = 0.22
      this.volume.connect(audio.destination)
      this.throttle = audio.createGain()
      this.throttle.gain.value = 0
      this.throttle.connect(this.volume)
      this.filter = audio.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.Q.value = 0.7
      this.filter.connect(this.throttle)

      // Uneven combustion pulses, a half-speed undertone and filtered exhaust noise.
      const piston = (partials: number[], gain: number) => {
        const oscillator = audio.createOscillator()
        oscillator.setPeriodicWave(audio.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials)))
        const level = audio.createGain()
        level.gain.value = gain
        oscillator.connect(level).connect(this.filter!)
        oscillator.start()
        return oscillator
      }
      this.engine = piston([0, 1, 0.71, 0.53, 0.28, 0.36, 0.13, 0.15, 0.1, 0.08], 1)
      this.rumble = piston([0, 0.32, 0.04, 0.8, 0.06, 0.53, 0, 0.19], 0.47)
      const noise = audio.createBufferSource()
      noise.buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const samples = noise.buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.78
      noise.loop = true
      noise.connect(this.filter)
      noise.start()
    }
    if (this.audio.state === 'suspended') void this.audio.resume()
  }

  toggle() {
    this.enabled = !this.enabled
    this.unlock()
    if (this.volume) this.volume.gain.value = this.enabled ? 0.22 : 0
    this.chime([550, 824])
  }

  silence() {
    if (this.audio && this.throttle) this.throttle.gain.setTargetAtTime(0, this.audio.currentTime, 0.035)
  }

  rev(id: Vehicle, revs: number, menu = false) {
    if (!this.enabled || !this.audio || !this.engine || !this.throttle || !this.filter || !this.rumble) return
    const t = this.audio.currentTime
    const hz = firingRate(id, revs) * (1 + 0.015 * Math.sin(t * 31) + 0.012 * Math.sin(t * 47))
    this.engine.frequency.setTargetAtTime(hz, t, 0.048)
    this.rumble.frequency.setTargetAtTime(hz * 0.501, t, 0.063)
    this.filter.frequency.setTargetAtTime(270 + revs * 1510, t, 0.057)
    const engineGain = menu ? 0.225 : 0.35
    this.throttle.gain.setTargetAtTime(engineGain * (0.18 + 0.39 * revs), t, 0.054)
  }

  impact(kind: 'ball' | 'ice') {
    const audio = this.audio
    if (!this.enabled || !audio || !this.volume) return
    const ice = kind === 'ice'
    const notes = ice ? [152, 1470, 2260, 3090, 1860] : [268, 153]
    for (const [i, pitch] of notes.entries()) {
      const t = audio.currentTime + i * (ice ? .018 : .092)
      const osc = audio.createOscillator()
      const amp = audio.createGain()
      osc.type = ice ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(pitch, t)
      osc.frequency.exponentialRampToValueAtTime(ice && i ? pitch*.86 : pitch*.26, t + .115)
      amp.gain.setValueAtTime(.001, t)
      amp.gain.exponentialRampToValueAtTime(i ? .126 : .39, t+.004)
      amp.gain.exponentialRampToValueAtTime(.001, t+.224)
      osc.connect(amp).connect(this.volume)
      osc.start(t)
      osc.stop(t+.235)
    }
  }

  chime(notes: number[]) {
    const audio = this.audio
    if (!this.enabled || !audio || !this.volume) return
    for (const [i, note] of notes.entries()) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      const t = audio.currentTime + i * 0.083
      osc.type = note < 200 ? 'sawtooth' : 'square'
      osc.frequency.value = note
      gain.gain.setValueAtTime(0.3, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23)
      osc.connect(gain).connect(this.volume)
      osc.start(t)
      osc.stop(t + 0.24)
    }
  }
}
