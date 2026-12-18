import type { Player, Effect } from '../../packages/shared.ts'
import { clamp, distance } from '../../packages/map.ts'
export const settings = {
  volume: 55,
  music: 18,
  sensitivity: 5,
  resolution: 360,
  gore: true,
  crt: false,
  shake: true,
  muted: false,
  ...JSON.parse(localStorage.getItem('options') || '{}'),
} as {
  volume: number
  music: number
  sensitivity: number
  resolution: number
  gore: boolean
  crt: boolean
  shake: boolean
  muted: boolean
}
let ctx: AudioContext,
  beat = 0
export function audio() {
  if (!ctx) {
    ctx = new AudioContext()
    setInterval(() => {
      if (!settings.music || settings.muted || ctx.state !== 'running') return
      const bass = [55, 55, 0, 55, 65, 55, 0, 82, 55, 0, 55, 55, 49, 49, 65, 0][beat % 16]
      const v = settings.music * 0.001
      if (bass) tone(bass, 0.17, 'sawtooth', v, 0, bass * 0.96)
      if (beat % 4 === 0) tone(120, 0.23, 'sine', v * 5, 0, 32)
      if (beat % 8 === 4) tone(170, 0.11, 'noise', v * 2)
      if (beat % 2) tone(500, 0.045, 'noise', v * 0.65)
      beat++
    }, 158)
    setInterval(() => {
      if (document.pointerLockElement) {
        tone(420, 1.7, 'sine', 0.023, -0.8, 740)
        tone(720, 1.6, 'sine', 0.017, 0.65, 380)
      }
    }, 27000)
  }
  void ctx.resume()
}
export function tone(
  hz: number,
  duration: number,
  type: OscillatorType | 'noise' = 'square',
  vol = 0.08,
  pan = 0,
  to = hz * 0.45,
) {
  if (!ctx || settings.muted || !settings.volume) return
  const gain = ctx.createGain(),
    panner = ctx.createStereoPanner(),
    t = ctx.currentTime
  panner.pan.value = pan
  gain.gain.value = (vol * settings.volume) / 100
  gain.gain.exponentialRampToValueAtTime(0.00001, t + duration)
  gain.connect(panner).connect(ctx.destination)
  if (type === 'noise') {
    const b = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate),
      a = b.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = b
    src.connect(gain)
    src.start()
  } else {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = hz
    o.frequency.exponentialRampToValueAtTime(to, t + duration)
    o.connect(gain)
    o.start()
    o.stop(t + duration)
  }
}
export function sound(e: Effect, p: Player) {
  const d = distance(e.pos, p),
    pan = clamp(
      ((e.pos.x - p.x) * Math.cos(p.yaw) + (e.pos.z - p.z) * Math.sin(p.yaw)) / Math.max(d, 1),
      -1,
      1,
    ),
    v = 0.5 / (1 + d * 0.17)
  if (e.type === 'blast') {
    tone(e.style === 'plasma' ? 490 : 128, 0.58, 'sawtooth', v, pan, 22)
    tone(160, 0.59, 'noise', v, pan)
  }
  if (e.type === 'fire') {
    const note = (hz: number, secs: number, wave: OscillatorType | 'noise', gain: number, end: number) =>
      tone(hz, secs, wave, v * gain, pan, end)
    switch (e.style) {
      case 'rail':
        note(2100, 0.48, 'sawtooth', 0.55, 72)
        note(850, 0.65, 'sine', 0.6, 210)
        note(110, 0.29, 'square', 0.8, 25)
        break
      case 'plasma':
        note(510, 0.23, 'sine', 0.9, 95)
        note(290, 0.14, 'triangle', 0.58, 1250)
        break
      case 'arc':
        note(1150, 0.19, 'square', 0.4, 77)
        note(1640, 0.22, 'sawtooth', 0.42, 230)
        note(100, 0.14, 'noise', 0.55, 50)
        break
      case 'cart':
        note(81, 0.16, 'square', 0.68, 31)
        note(190, 0.08, 'noise', 0.65, 60)
        note(480, 0.065, 'triangle', 0.43, 150)
        break
      case 'rain':
        note(1260, 0.135, 'sine', 0.73, 410)
        note(670, 0.105, 'triangle', 0.6, 1780)
        break
      case 'scatter':
        note(133, 0.36, 'sawtooth', 0.98, 21)
        note(88, 0.44, 'noise', 0.94, 40)
        note(65, 0.49, 'sine', 1, 27)
        break
      case 'frost':
        note(2620, 0.39, 'triangle', 0.45, 1600)
        note(2150, 0.32, 'sine', 0.39, 1100)
        note(170, 0.29, 'noise', 0.77, 50)
        break
      case 'rocket':
        note(170, 0.56, 'noise', 0.85, 50)
        note(136, 0.53, 'triangle', 1.3, 25)
        note(310, 0.34, 'sawtooth', 0.55, 46)
        break
      case 'slug':
        note(221, 0.14, 'sawtooth', 0.68, 48)
        note(200, 0.145, 'noise', 0.75, 60)
        break
      default:
        note(150, 0.14, 'sawtooth', 0.57, 25)
        note(200, 0.08, 'noise', 0.48, 50)
    }
  }
  if (e.type === 'hit') tone(65, 0.3, 'square', v, pan)
  if (e.id !== p.id) return
  if (e.type === 'loot') tone(320, 0.15, 'square', 0.12, 0, 780)
  if (e.type === 'build') {
    tone(170, 0.26, 'noise', 0.22)
    tone(260, 0.38, 'square', 0.2, 0, 900)
  }
  if (e.type === 'kill') tone(720, 0.6, 'triangle', 0.25)
}

const lines = [
  'Send me the bill!',
  'Off my lawn!',
  'One nil!',
  'I call the leftovers!',
  'That one was free!',
  'Time for a coffee.',
  'Safety first!',
  'Keep it down!',
]
export function voice(skin: number) {
  if (settings.muted || !settings.volume || !('speechSynthesis' in window) || speechSynthesis.speaking) return
  const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en'))
  if (!voice) return
  const phrase = new SpeechSynthesisUtterance(lines[skin])
  phrase.voice = voice
  phrase.volume = settings.volume * 0.005
  phrase.rate = 0.95
  phrase.pitch = 0.65 + skin * 0.055
  speechSynthesis.speak(phrase)
}
