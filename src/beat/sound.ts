import type { Side, Song } from './music.ts'

// All hit times and visuals are relative to the same audio clock.
// A new source at the saved offset keeps pauses sample-accurate.
export class Soundtrack {
  private ctx?: AudioContext
  private buffer?: AudioBuffer
  private song?: Song
  private source?: AudioBufferSourceNode
  private active = new Set<OscillatorNode>()
  private start = 0
  private loading?: AbortController

  async unlock() {
    this.ctx ??= new AudioContext()
    await this.ctx.resume()
  }

  async load(song: Song) {
    if (song === this.song && this.buffer) return
    const request = new AbortController()
    this.loading = request
    const response = await fetch('../' + song.id + '.mp3?bpm=' + song.bpm, { signal: request.signal })
    if (!response.ok) throw Error('music')
    const decoded = await this.ctx!.decodeAudioData(await response.arrayBuffer())
    if (request.signal.aborted) return
    this.loading = undefined
    this.buffer = decoded
    this.song = song
  }

  play(from: number, step: number) {
    this.stop()
    const ctx = this.ctx!
    const sound = ctx.createBufferSource()
    sound.buffer = this.buffer!
    const music = ctx.createGain()
    music.gain.value = 0.71
    sound.connect(music).connect(ctx.destination)
    this.start = ctx.currentTime + 0.08 + step * 4 - from
    sound.start(this.start + from, from)
    this.source = sound
    for (let i = 4; i > 0; i--) this.tone(i === 4 ? 940 : 640, 0.074, 0.13, this.start + from - i * step)
  }

  time() {
    const ctx = this.ctx!
    return ctx.currentTime - this.start - Math.min(0.25, ctx.outputLatency || 0)
  }

  private tone(hz: number, duration: number, volume: number, when: number, chime = false) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = chime ? 'sine' : 'triangle'
    osc.frequency.setValueAtTime(hz, when)
    gain.gain.setValueAtTime(0, when)
    gain.gain.linearRampToValueAtTime(volume, when + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
    osc.connect(gain).connect(ctx.destination)
    this.active.add(osc)
    osc.onended = () => this.active.delete(osc)
    osc.start(when)
    osc.stop(when + duration)
  }

  hit(side: Side) {
    const now = this.ctx!.currentTime
    const root = 440 * 2 ** ((this.song!.key - 69) / 12)
    const hz = root * (side ? 3 : 2)
    this.tone(hz, 0.17, 0.11, now, true)
    this.tone(hz * 2, 0.075, 0.036, now, true)
  }

  stop() {
    this.loading?.abort()
    this.loading = undefined
    this.source?.stop()
    this.source = undefined
    for (const node of this.active) node.stop()
    this.active.clear()
  }
}
