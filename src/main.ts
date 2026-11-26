import './style.css'
import { load, save, reset, type Profile } from './store'
import { startTracker } from './pose'
import { movement, balance, walking, strength, mirror, type Game, type Result } from './games'

interface Mode { id: string; name: string; icon: string; blurb: string; game: Game }
const MODES: Mode[] = [
  { id: 'movement', name: 'Movement Challenge', icon: '🎯', blurb: 'Reach and touch the glowing pads.', game: movement },
  { id: 'balance', name: 'Balance Game', icon: '⚖️', blurb: 'Hold your stance as long as you can.', game: balance },
  { id: 'walking', name: 'Walking Mission', icon: '🚶', blurb: 'Walk the steps to reach the destination.', game: walking },
  { id: 'strength', name: 'Strength Levels', icon: '💪', blurb: 'Reps and sets that get harder.', game: strength },
  { id: 'mirror', name: 'Mirror Moves', icon: '🪞', blurb: 'Copy the pose shown on screen.', game: mirror }
]

const app = document.getElementById('app') as HTMLElement
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const playerLevel = (xp: number): number => Math.floor(xp / 100) + 1

let p: Profile = load()
let stop = (): void => {}
let back = (): void => {}

function show(html: string, onBack: () => void): void {
  stop(); stop = () => {}
  back = onBack
  app.innerHTML = html
  const first = app.querySelector<HTMLElement>('[data-f]:not(:disabled)')
  if (first) first.focus()
}

function home(): void {
  show(`<div class="bar"><div><h1>RehabQuest</h1><p class="mut">Movement, balance, walking and strength</p></div>
      <div><b>Player level ${playerLevel(p.xp)}</b>, ${p.xp} XP<div class="xp"><i style="width:${p.xp % 100}%"></i></div></div></div>
    <div class="cards">${MODES.map((m) => `<button class="card" data-f data-m="${m.id}"><span class="ico">${m.icon}</span><b>${m.name}</b><span class="mut">${m.blurb}</span></button>`).join('')}</div>
    <div class="row"><button data-f id="hist">History</button><button data-f id="fs">Fullscreen</button>
      <label class="mut">Name <input data-f id="name" value="${esc(p.name)}" maxlength="20" /></label></div>
    <p class="note">Not a medical device. Exercise with supervision and stop if you feel pain.</p>`, home)
  app.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => {
    b.onclick = () => levels(MODES.filter((m) => m.id === b.dataset.m)[0])
  })
  $('hist').onclick = history
  $('fs').onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen()
  }
  ;($('name') as HTMLInputElement).onchange = (e) => {
    p.name = (e.target as HTMLInputElement).value.trim() || 'Player'
    save(p)
  }
}

function levels(m: Mode): void {
  const open = p.levels[m.id] || 1
  show(`<div class="bar"><h1>${m.icon} ${m.name}</h1></div><h2>Choose a level</h2>
    <div class="lv">${[1, 2, 3, 4, 5].map((n) => `<button data-f data-l="${n}" ${n > open ? 'disabled' : ''}>${n > open ? '🔒' : 'Level ' + n}</button>`).join('')}</div>
    <p class="mut">Complete a level to unlock the next one.</p>
    <div class="row"><button data-f id="b">Back</button>${m.id !== 'movement' ? `<button data-f id="cam">Camera tracking: ${p.cam ? 'On' : 'Off'}</button>` : ''}</div>`, home)
  $('b').onclick = home
  if (m.id !== 'movement') $('cam').onclick = () => { p.cam = !p.cam; save(p); levels(m) }
  if (p.cam && m.id !== 'movement') stop = startTracker(app, () => {}) // camera test: permission prompt and preview right here
  app.querySelectorAll<HTMLElement>('[data-l]').forEach((b) => { b.onclick = () => play(m, Number(b.dataset.l)) })
}

function play(m: Mode, level: number): void {
  show(`<div class="bar"><h2>${m.name}, level ${level}</h2><button data-f id="q">Quit</button></div><div class="game" id="g"></div>`, () => levels(m))
  $('q').onclick = () => levels(m)
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {})
  const g = $('g')
  stop = m.game(level, g, (r) => end(m, level, r), !!p.cam && m.id !== 'movement')
  const first = g.querySelector<HTMLElement>('[data-f]')
  if (first) first.focus()
}

function end(m: Mode, level: number, r: Result): void {
  const gain = r.win ? 20 + level * 10 : 5
  const before = playerLevel(p.xp)
  const wasOpen = p.levels[m.id] || 1
  const unlocked = r.win && level < 5 && level + 1 > wasOpen
  p.xp += gain
  if (unlocked) p.levels[m.id] = level + 1
  p.sessions.unshift({ date: new Date().toISOString(), mode: m.name, level, score: r.score, detail: r.detail })
  p.sessions = p.sessions.slice(0, 50)
  save(p)
  show(`<div class="game"><div class="ico">${r.win ? '🏆' : '👍'}</div><h1>${r.win ? 'Level complete' : 'Good effort'}</h1>
    <p class="hud">${r.detail}</p>
    <p>+${gain} XP${playerLevel(p.xp) > before ? '. Player level ' + playerLevel(p.xp) + ' reached' : ''}${unlocked ? '. Level ' + (level + 1) + ' unlocked' : ''}</p>
    <div class="row"><button class="primary" data-f id="a">Play again</button>${r.win && level < 5 ? '<button data-f id="n">Next level</button>' : ''}<button data-f id="h">Home</button></div></div>`, () => levels(m))
  $('a').onclick = () => play(m, level)
  if (r.win && level < 5) $('n').onclick = () => play(m, level + 1)
  $('h').onclick = home
}

function history(): void {
  const rows = p.sessions.slice(0, 20).map((s) =>
    `<tr><td>${new Date(s.date).toLocaleString()}</td><td>${s.mode}</td><td>${s.level}</td><td>${s.detail}</td></tr>`).join('')
  show(`<div class="bar"><h1>History</h1></div>
    ${rows ? `<table><thead><tr><th>Date</th><th>Mode</th><th>Level</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="mut">No sessions yet. Play a game to see it here.</p>'}
    <div class="row"><button data-f id="b">Back</button><button data-f id="clr">Clear all data</button></div>`, home)
  $('b').onclick = home
  $('clr').onclick = () => { if (confirm('Delete all progress on this device?')) { p = reset(); home() } }
}

/* Remote / keyboard navigation: arrows move focus to the nearest button in that direction */
const centre = (el: HTMLElement): { x: number; y: number } => {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}
const DIRS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

addEventListener('keydown', (e) => {
  const el = document.activeElement as HTMLElement
  const typing = el && el.tagName === 'INPUT'
  if (e.key === 'Escape' || (e.key === 'Backspace' && !typing)) { e.preventDefault(); back(); return }
  const d = DIRS[e.key]
  if (!d || (typing && d[1] === 0)) return
  e.preventDefault()
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-f]:not(:disabled)'))
  if (items.indexOf(el) < 0) { if (items[0]) items[0].focus(); return }
  const c = centre(el)
  let best: HTMLElement | null = null
  let bestScore = Infinity
  items.forEach((it) => {
    if (it === el) return
    const o = centre(it)
    const dx = o.x - c.x, dy = o.y - c.y
    const along = dx * d[0] + dy * d[1]
    if (along <= 0) return
    const score = along + Math.abs(dx * d[1] + dy * d[0]) * 2
    if (score < bestScore) { bestScore = score; best = it }
  })
  if (best) (best as HTMLElement).focus()
})

home()
