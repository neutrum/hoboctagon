import { touchMode } from './input.ts'
import { cast } from '../../packages/shared.ts'
import { settings, audio, tone } from './audio.ts'
export const el = (id: string) => document.getElementById(id)!
export const panel = el('panel') as HTMLDialogElement
export const html = (id: string, s: string) => {
  const a = el(id)
  if (a.innerHTML !== s) a.innerHTML = s
}
export const face = (i: number) =>
  'background-position:' + ((i % 4) * 100) / 3 + '% ' + (i < 4 ? 0 : 100) + '%'
export function modal(title: string, body: string, back: () => void) {
  panel.innerHTML = '<button class="close" aria-label="Back">×</button><h2>' + title + '</h2>' + body
  panel.oncancel = (e) => {
    e.preventDefault()
    back()
  }
  ;(panel.querySelector('.close') as HTMLButtonElement).onclick = back
  if (!panel.open) panel.showModal()
}
export const close = () => panel.close()
export function options(back: () => void, resize: () => void) {
  const ranges = ['volume', 'music', 'sensitivity'] as const,
    checks = ['gore', 'shake', 'crt'] as const
  modal(
    'Settings',
    ranges
      .map(
        (key, i) =>
          '<label>' +
          ['Master volume', 'Music', touchMode ? 'Aim sensitivity' : 'Mouse sensitivity'][i] +
          '<input type="range" id="' +
          key +
          '" min="' +
          (i === 2 ? 1 : 0) +
          '" max="' +
          (i === 2 ? 12 : 100) +
          '" value="' +
          settings[key] +
          '"></label>',
      )
      .join('') +
      '<label>Resolution<select id="resolution">' +
      [360, 540, 720, 1080]
        .map(
          (n) =>
            '<option ' +
            (settings.resolution === n ? 'selected' : '') +
            ' value="' +
            n +
            '">' +
            n +
            'p</option>',
        )
        .join('') +
      '</select></label>' +
      checks
        .map(
          (k, i) =>
            '<label>' +
            ['Blood effects', 'Screen shake', 'CRT scanlines'][i] +
            '<input id="' +
            k +
            '" type="checkbox" ' +
            (settings[k] ? 'checked' : '') +
            '></label>',
        )
        .join('') +
      '<p class="help">' +
      (touchMode
        ? 'Left stick to move, push to the edge to sprint.<br>Drag to aim, even while holding Fire or Alt.<br>Tap a weapon to equip it. Open Craft to build or drop a gun. Hold the trophy for scores.'
        : 'WASD move · Shift sprint · Space jump<br>Mouse aim · LMB strike · RMB heavy attack<br>Q craft · E take weapon · G drop · R reload<br>1–3 weapons · Tab scores · Esc menu') +
      '</p><button id="done" class="action primary">Done</button>',
    back,
  )
  panel.oninput = () => {
    for (const key of ranges) settings[key] = Number((el(key) as HTMLInputElement).value)
    for (const key of checks) settings[key] = (el(key) as HTMLInputElement).checked
    const n = Number((el('resolution') as HTMLSelectElement).value)
    if (settings.resolution !== n) {
      settings.resolution = n
      resize()
    }
    save()
  }
  el('done').onclick = back
}
function save() {
  localStorage.setItem('options', JSON.stringify(settings))
  el('game').classList.toggle('crt', settings.crt)
  html('soundbtn', '<svg><use href="' + (settings.muted ? '#muted' : '#sound') + '"/></svg>')
}
export function menu(start: (name: string, skin: number, room: string, practice: boolean) => void) {
  const shapes: Record<string, string> = {
    H: 'M0 0H29V56H55V0H84V144H55V86H29V144H0Z',
    O: 'M12 0H72L84 12V132L72 144H12L0 132V12ZM30 25V119H54V25Z',
    B: 'M0 0H72L84 12V60L73 71L84 82V132L72 144H0ZM29 25V58H54V25ZM29 84V119H54V84Z',
    C: 'M12 0H72L84 12V54H54V25H30V119H54V89H84V132L72 144H12L0 132V12Z',
    T: 'M0 0H84V28H57V144H27V28H0Z',
    A: 'M15 0H69L86 144H55L53 114H30L27 144H-2ZM41 24L33 89H50L44 24Z',
    G: 'M12 0H72L84 12V47H54V25H30V119H55V87H42V63H84V144H63L59 136L51 144H12L0 132V12Z',
    N: 'M0 0H31L58 79L54 0H84V144H55L27 69L30 144H0Z',
  }
  const letters = [...'HOBOCTAGON']
    .map((l, i) => '<path transform="translate(' + 92 * i + ' 0)" d="' + shapes[l] + '"/>')
    .join('')
  html(
    'letters',
    '<g transform="translate(2 7)" fill="#a52b17" stroke="#120c17" stroke-width="8">' +
      letters +
      '</g><g filter="url(#wear)" fill="#ffebc5">' +
      letters +
      '</g>',
  )
  html(
    'sparks',
    Array.from(
      { length: 35 },
      () => '<i style="left:' + Math.random() * 98 + '%;animation-delay:-' + Math.random() * 9 + 's"></i>',
    ).join(''),
  )
  save()
  document.addEventListener(
    'click',
    (e) => {
      if ((e.target as Element).closest('#touch-pad')) return
      audio()
      tone(170, 0.08)
    },
    true,
  )
  el('options').onclick = () => options(close, () => {})
  el('soundbtn').onclick = () => {
    settings.muted = !settings.muted
    save()
  }
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = () => {
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => {})
  }
  async function status() {
    const ok = await fetch('/health', { cache: 'no-store' })
      .then((r) => r.ok)
      .catch(() => false)
    el('status').classList.toggle('up', ok)
    el('status').textContent = ok ? 'Server online' : 'Server offline'
  }
  void status()
  setInterval(status, 20000)
  const invite = new URLSearchParams(location.search).get('room') || ''
  function setup(mode: string) {
    const join = mode === 'join',
      solo = mode === 'practice'
    let skin = Number(localStorage.getItem('skin') || 0)
    panel.oninput = null
    modal(
      join ? 'Join room' : solo ? 'Solo practice' : 'Create room',
      '<form id="setup">' +
        (join
          ? '<label for="code">Room code</label><input id="code" type="text" required maxlength="6" pattern="[a-fA-F0-9]{6}" placeholder="6 characters">'
          : '') +
        '<label for="name">Nickname</label><input type="text" id="name" required maxlength="16" autocomplete="off"><div class="label">Choose fighter <strong id="who"></strong></div><div class="fighters">' +
        cast
          .map(
            (n, i) =>
              '<button type="button" class="face" aria-label="' + n + '" style="' + face(i) + '"></button>',
          )
          .join('') +
        '</div><p class="error" id="error"></p><p class="help">' +
        (touchMode
          ? 'Move with the stick · Drag to aim · Hold Fire to shoot'
          : solo
            ? '2 • The Landlord   /   3 • Slovak Railgun'
            : 'Free-for-all · 2–8 players · 30 frags or 10 min') +
        '</p><button class="primary action" id="go">' +
        (join ? 'Join fight' : solo ? 'Start practice' : 'Open room') +
        '</button></form>',
      close,
    )
    if (join) (el('code') as HTMLInputElement).value = invite
    const input = el('name') as HTMLInputElement
    const select = (i: number) => {
      if (!input.value || input.value === cast[skin]) input.value = cast[i]
      skin = i
      el('who').textContent = cast[i]
      panel.querySelectorAll('.face').forEach((a, j) => a.classList.toggle('chosen', i === j))
    }
    input.value = localStorage.getItem('nickname') || cast[skin]
    select(skin)
    panel.querySelectorAll<HTMLButtonElement>('.face').forEach((b, i) => (b.onclick = () => select(i)))
    el('setup').onsubmit = (e) => {
      e.preventDefault()
      audio()
      localStorage.setItem('nickname', input.value)
      localStorage.setItem('skin', String(skin))
      start(input.value, skin, join ? (el('code') as HTMLInputElement).value.trim().toUpperCase() : '', solo)
    }
  }
  document
    .querySelectorAll<HTMLButtonElement>('[data-mode]')
    .forEach((b) => (b.onclick = () => setup(b.dataset.mode!)))
  if (invite) setup('join')
}
