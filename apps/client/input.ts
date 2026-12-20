// Both input devices send the same actions to the simulation.
export const codes: Record<string, number> = {
  KeyW: 1,
  KeyS: 2,
  KeyA: 4,
  KeyD: 8,
  ShiftLeft: 16,
  Space: 32,
  KeyE: 256,
  KeyG: 512,
  KeyR: 1024,
  Digit1: 2048,
  Digit2: 4096,
  Digit3: 8192,
}
export const primary = 64
export const heavy = 128
export const touchMode =
  matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches)

type Finger = {
  action: string
  target: HTMLElement
  x: number
  y: number
  held: number
}

export function touchControls(
  pad: HTMLElement,
  playing: () => boolean,
  look: (dx: number, dy: number) => void,
) {
  const stick = pad.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('i')!
  const fingers = new Map<number, Finger>()
  let taps = 0

  function steer(f: Finger) {
    const r = stick.getBoundingClientRect()
    const x = (f.x - r.left) * 2 / r.width - 1
    const y = (f.y - r.top) * 2 / r.height - 1
    const distance = Math.hypot(x, y)
    const scale = 72 / Math.max(1, distance)
    knob.style.transform = 'translate(' + x * scale + '%, ' + y * scale + '%)'
    stick.classList.toggle('sprinting', distance >= 0.8)
    f.held = 0
    if (distance < 0.18) return
    // Eight directions, with a second speed at the outer edge.
    if (Math.abs(x) > distance * 0.38) f.held |= x > 0 ? codes.KeyD : codes.KeyA
    if (Math.abs(y) > distance * 0.38) f.held |= y > 0 ? codes.KeyS : codes.KeyW
    if (distance >= 0.8) f.held |= codes.ShiftLeft
  }

  function release(id: number) {
    const f = fingers.get(id)
    if (!f) return
    fingers.delete(id)
    if (f.action === 'move') {
      knob.style.transform = ''
      stick.classList.remove('sprinting')
    }
    if (![...fingers.values()].some((other) => other.target === f.target))
      f.target.classList.remove('held')
  }

  function reset() {
    for (const id of fingers.keys()) release(id)
    taps = 0
  }

  pad.addEventListener('pointerdown', (e) => {
    if (!playing()) return
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-input]') ?? pad
    const action = target.dataset.input ?? 'look'
    if (target.matches(':disabled')) return
    if (action === 'click') {
      // A second finger doesn't generate a compatibility click while moving.
      if (!e.isPrimary) {
        e.preventDefault()
        target.click()
      }
      return
    }
    e.preventDefault()
    if (action === 'move' && stick.classList.contains('held')) return
    pad.setPointerCapture(e.pointerId)
    const bit = action === 'fire' ? primary : action === 'heavy' ? heavy : codes[action] ?? 0
    const f = { action, target, x: e.clientX, y: e.clientY, held: bit < 512 ? bit : 0 }
    fingers.set(e.pointerId, f)
    if (target !== pad) target.classList.add('held')
    if (action === 'move') steer(f)
    // A quick tap can start and finish between two 60 Hz simulation steps.
    taps |= bit
  })

  pad.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId)
    if (!f || !playing()) return
    if (f.action === 'look' || f.action === 'fire' || f.action === 'heavy') {
      const span = Math.min(innerWidth, 2 * innerHeight)
      look((e.clientX - f.x) / span, (e.clientY - f.y) / span)
    }
    f.x = e.clientX
    f.y = e.clientY
    if (f.action === 'move') steer(f)
  })
  const end = (e: PointerEvent) => release(e.pointerId)
  pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = end
  window.addEventListener('resize', reset)

  return {
    reset,
    get scores() {
      return [...fingers.values()].some((f) => f.action === 'scores')
    },
    sample() {
      let bits = taps
      taps = 0
      for (const f of fingers.values()) bits |= f.held
      return bits
    },
  }
}
