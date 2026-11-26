import { startTracker, type Lm } from './pose'

export interface Result { score: number; detail: string; win: boolean }
export type Game = (level: number, host: HTMLElement, done: (r: Result) => void, cam: boolean) => () => void

const $ = <T extends HTMLElement = HTMLElement>(h: HTMLElement, s: string): T => h.querySelector(s) as T
const onKey = (fn: (e: KeyboardEvent) => void): (() => void) => {
  addEventListener('keydown', fn)
  return () => removeEventListener('keydown', fn)
}

/* ---------- Movement challenge: touch the glowing pad ---------- */
const PAD_KEYS: Record<string, number> = { '7': 0, '8': 1, '9': 2, '4': 3, '5': 4, '6': 5, '1': 6, '2': 7, '3': 8 }

export const movement: Game = (level, host, done) => {
  const limit = [4000, 3200, 2600, 2100, 1700][level - 1]
  const total = 10
  let n = 0, hits = 0, cur = -1, t = 0
  host.innerHTML = `<div class="hud" id="s"></div>
    <div class="grid">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<button class="pad" data-f aria-label="Pad ${i + 1}"></button>`).join('')}</div>
    <p class="note">Touch the amber pad. Keyboard: numpad 1–9. Remote: arrows + OK.</p>`
  const pads = Array.from(host.querySelectorAll<HTMLElement>('.pad'))
  const next = (): void => {
    clearTimeout(t)
    pads.forEach((p) => p.classList.remove('on'))
    if (n >= total) return done({ score: hits, detail: `${hits} of ${total} targets`, win: hits >= 8 })
    let i = cur
    while (i === cur) i = Math.floor(Math.random() * 9)
    cur = i
    n++
    pads[i].classList.add('on')
    $(host, '#s').textContent = `Target ${n} of ${total}, hits ${hits}`
    t = window.setTimeout(next, limit)
  }
  const hit = (i: number): void => { if (i === cur) { hits++; next() } }
  pads.forEach((p, i) => p.addEventListener('click', () => hit(i)))
  const off = onKey((e) => { if (e.key in PAD_KEYS) hit(PAD_KEYS[e.key]) })
  next()
  return () => { clearTimeout(t); off() }
}

/* ---------- camera helpers (landmarks: 11/12 shoulders, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles; y grows downwards) ---------- */
type Pose = Lm[]
const ok = (lm: Pose, ...i: number[]): boolean => i.every((k) => lm[k] && (lm[k].visibility ?? 1) > 0.5)
const wOf = (lm: Pose): number => Math.abs(lm[11].x - lm[12].x) || 0.01
const thOf = (lm: Pose): number => Math.abs((lm[23].y + lm[24].y) / 2 - (lm[11].y + lm[12].y) / 2) || 0.01
const legRatio = (lm: Pose, side: 0 | 1): number => (lm[25 + side].y - lm[23 + side].y) / thOf(lm) // standing ~1.0, knee lifted or seated < 0.6
const cam = (host: HTMLElement, on: boolean, f: (lm: Pose) => void): (() => void) => (on ? startTracker(host, f) : () => {})

/* ---------- Balance: hold a stance ---------- */
const POSES: [string, number][] = [
  ['Feet together', 15], ['Semi-tandem stance', 20], ['Tandem stance, heel to toe', 20], ['Stand on one leg', 15], ['Stand on one leg', 30]
]

export const balance: Game = (level, host, done, useCam) => {
  const [pose, goal] = POSES[level - 1]
  const oneLeg = level >= 4
  let best = 0, slips = 0, hold = false, t0 = Date.now()
  let seen = 0, hipX = 0, w = 1, lifted = false
  let base: number | null = null
  host.innerHTML = `<h2>${pose}</h2>
    <div class="ring" id="r"><div><div class="big" id="t">3</div><div class="mut" id="m">Get ready</div></div></div>
    <div class="row"><button class="primary" data-f id="slip">Foot down</button><button data-f id="fin">Finish</button></div>
    <p class="note">Goal: ${goal} seconds in a row. ${useCam ? 'Camera: stand 2-3 m away, whole body visible. A foot down or a big sway ends the hold.' : 'Tap Foot down if you lose balance.'} Stand next to a stable support or with a helper.</p>`
  const t = $(host, '#t'), r = $(host, '#r'), m = $(host, '#m')
  const finish = (): void => done({ score: Math.round(best * 10) / 10, detail: `Best hold ${best.toFixed(1)} s, ${slips} foot-downs`, win: best >= goal })
  const slip = (): void => {
    if (!hold) return
    slips++; hold = false; base = null; t0 = Date.now()
    r.style.setProperty('--p', '0')
  }
  const stopCam = cam(host, useCam, (lm) => {
    if (!ok(lm, 11, 12, 23, 24, 27, 28)) return
    seen = Date.now()
    w = wOf(lm)
    hipX = (lm[23].x + lm[24].x) / 2
    lifted = Math.abs(lm[27].y - lm[28].y) > 0.25 * thOf(lm)
  })
  const iv = window.setInterval(() => {
    if (useCam && Date.now() - seen > 1000) {
      hold = false; base = null; t0 = Date.now()
      t.textContent = '...'; m.textContent = 'Stand where the camera sees your whole body'
      return
    }
    const s = (Date.now() - t0) / 1000
    if (!hold) {
      const c = 3 - Math.floor(s)
      m.textContent = 'Get ready'
      if (c > 0) { t.textContent = String(c); return }
      hold = true; t0 = Date.now(); m.textContent = 'Hold'
      return
    }
    if (useCam && s > 1.5) {
      if (base === null) base = hipX
      if (Math.abs(hipX - base) > 0.6 * w || (oneLeg && !lifted)) { slip(); return }
    }
    best = Math.max(best, s)
    t.textContent = s.toFixed(1)
    r.style.setProperty('--p', String(Math.min(100, (s / goal) * 100)))
    if (s >= goal) finish()
  }, 100)
  $(host, '#slip').addEventListener('click', slip)
  $(host, '#fin').addEventListener('click', finish)
  return () => { clearInterval(iv); stopCam() }
}

/* ---------- Walking mission: count steps to a destination ---------- */
const MISSIONS: [string, number][] = [
  ['Walk to the mailbox', 30], ['Walk around the park', 60], ['Walk to the market', 100], ['Walk to the lake', 150], ['Walk to the mountain hut', 220]
]

export const walking: Game = (level, host, done, useCam) => {
  const [place, goal] = MISSIONS[level - 1]
  let steps = 0
  const t0 = Date.now()
  host.innerHTML = `<h2>${place}</h2>
    <div class="big" id="n">0</div><div class="mut" id="i">of ${goal} steps</div>
    <div class="track"><i id="b"></i><span id="w">🚶</span></div>
    <div class="row"><button class="primary" data-f id="step">+1 step</button><button data-f id="fin">Finish</button></div>
    <p class="note">${useCam ? 'Camera counts your steps: march or walk in place facing it, 2-3 m away, whole body visible. +1 still works for a helper.' : 'Tap +1 for each step: patient or helper. Space, OK or a presenter clicker work too.'}</p>`
  const finish = (): void => {
    const secs = Math.max(1, Math.round((Date.now() - t0) / 1000))
    done({ score: steps, detail: `${steps} steps in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}, ${Math.round((steps / secs) * 60)} steps/min`, win: steps >= goal })
  }
  const step = (): void => {
    steps++
    const pct = Math.min(100, (steps / goal) * 100)
    $(host, '#n').textContent = String(steps)
    $(host, '#b').style.width = pct + '%'
    $(host, '#w').style.left = pct + '%'
    $(host, '#i').textContent = pct >= 75 ? 'Almost there' : pct >= 50 ? 'Halfway there' : `of ${goal} steps`
    if (steps >= goal) finish()
  }
  $(host, '#step').addEventListener('click', step)
  $(host, '#fin').addEventListener('click', finish)
  const up = [false, false]
  let last = 0
  const stopCam = cam(host, useCam, (lm) => {
    if (!ok(lm, 11, 12, 23, 24, 25, 26)) return
    ;([0, 1] as const).forEach((s) => {
      const r = legRatio(lm, s)
      if (!up[s] && r < 0.6) {
        up[s] = true
        if (Date.now() - last > 250) { last = Date.now(); step() }
      } else if (up[s] && r > 0.8) up[s] = false
    })
  })
  return stopCam
}

/* ---------- Strength levels: reps and sets with rest ---------- */
type Kind = 'stand' | 'squat' | 'arms'
const EXERCISES: [string, number, number, Kind][] = [
  ['Sit-to-stand', 5, 2, 'stand'], ['Overhead arm raises', 8, 2, 'arms'], ['Sit-to-stand', 10, 2, 'stand'], ['Mini squats, hold a support', 10, 3, 'squat'], ['Sit-to-stand', 12, 3, 'stand']
]
const REST = 20

export const strength: Game = (level, host, done, useCam) => {
  const [name, reps, sets, kind] = EXERCISES[level - 1]
  let set = 1, n = 0, total = 0, rest = 0, iv = 0
  host.innerHTML = `<h2>${name}</h2><div class="hud" id="s"></div><div class="big" id="n"></div>
    <div class="row"><button class="primary" data-f id="rep">+1 rep</button><button data-f id="fin">Finish</button></div>
    <p class="note" id="msg"></p>`
  const draw = (): void => {
    $(host, '#s').textContent = `Set ${set} of ${sets}, ${reps} reps each`
    $(host, '#n').textContent = rest > 0 ? `${rest} s` : `${n} / ${reps}`
    $(host, '#msg').textContent = rest > 0 ? 'Rest. Press +1 to skip the rest.'
      : useCam ? (kind === 'arms' ? 'Camera counts your reps: raise both hands above your head, then lower them.' : 'Camera counts your reps: face it, 2-3 m away, hips and knees visible.')
      : 'Move slowly, breathe out on effort. Stop if you feel pain.'
  }
  const finish = (win: boolean): void => done({ score: total, detail: `${total} reps, ${Math.min(set, sets)} of ${sets} sets`, win })
  const rep = (): void => {
    if (rest > 0) { rest = 0; clearInterval(iv); draw(); return }
    n++; total++
    if (n >= reps) {
      if (set >= sets) return finish(true)
      set++; n = 0; rest = REST
      iv = window.setInterval(() => { rest--; if (rest <= 0) clearInterval(iv); draw() }, 1000)
    }
    draw()
  }
  $(host, '#rep').addEventListener('click', rep)
  $(host, '#fin').addEventListener('click', () => finish(false))
  let down = kind === 'arms', lastRep = 0
  const stopCam = cam(host, useCam, (lm) => {
    if (rest > 0) return
    let lo: boolean, hi: boolean
    if (kind === 'arms') {
      if (!ok(lm, 11, 12, 15, 16)) return
      const m = ((lm[11].y + lm[12].y) / 2 - (lm[15].y + lm[16].y) / 2) / wOf(lm)
      lo = m < 0.1; hi = m > 0.9
    } else {
      if (!ok(lm, 11, 12, 23, 24, 25, 26)) return
      const r = (legRatio(lm, 0) + legRatio(lm, 1)) / 2
      const sq = kind === 'squat'
      lo = r < (sq ? 0.75 : 0.55); hi = r > (sq ? 0.88 : 0.8)
    }
    if (lo) down = true
    else if (hi && down && Date.now() - lastRep > 700) { down = false; lastRep = Date.now(); rep() }
  })
  draw()
  return () => { clearInterval(iv); stopCam() }
}

/* ---------- Mirror Moves: copy the pose shown on screen ---------- */
const ARMS = [11, 12, 15, 16], LEGS = [11, 12, 23, 24, 25, 26]
const POSE_DEFS: [string, number[], (lm: Pose, w: number) => boolean][] = [
  ['Raise both arms', ARMS, (l) => l[15].y < l[11].y && l[16].y < l[12].y],
  ['Raise your left arm', ARMS, (l) => l[15].y < l[11].y && l[16].y > l[12].y + 0.05],
  ['Raise your right arm', ARMS, (l) => l[16].y < l[12].y && l[15].y > l[11].y + 0.05],
  ['Arms out to the sides', ARMS, (l, w) => Math.abs(l[15].x - l[12].x) > 1.8 * w && Math.abs(l[16].x - l[11].x) > 1.8 * w && Math.abs(l[15].y - l[11].y) < 0.5 * w && Math.abs(l[16].y - l[12].y) < 0.5 * w],
  ['Lift your left knee', LEGS, (l) => legRatio(l, 0) < 0.6],
  ['Lift your right knee', LEGS, (l) => legRatio(l, 1) < 0.6]
]

export const mirror: Game = (level, host, done, useCam) => {
  const N = [4, 5, 6, 7, 8][level - 1]
  const need = [1, 1, 1.5, 1.5, 2][level - 1] * 1000
  const limit = [15, 12, 10, 9, 8][level - 1]
  const pool = level <= 2 ? POSE_DEFS.slice(0, 4) : POSE_DEFS
  let i = 0, matched = 0, since = 0, t0 = Date.now(), cur = pool[0]
  host.innerHTML = `<div class="hud" id="s"></div><h1 id="p"></h1>
    <div class="ring" id="r"><div><div class="big" id="t"></div><div class="mut">seconds left</div></div></div>
    <div class="row"><button class="primary" data-f id="ok">Done</button><button data-f id="skip">Skip</button></div>
    <p class="note">${useCam ? 'The camera checks the pose: hold it steady. Done and Skip are for a helper.' : 'A helper taps Done when the pose is right.'}</p>`
  const r = $(host, '#r')
  const next = (): void => {
    since = 0
    r.style.setProperty('--p', '0')
    if (i >= N) return done({ score: matched, detail: `${matched} of ${N} poses`, win: matched >= Math.ceil(N * 0.8) })
    let c = cur
    while (c === cur) c = pool[Math.floor(Math.random() * pool.length)]
    cur = c; i++; t0 = Date.now()
    $(host, '#p').textContent = cur[0]
    $(host, '#s').textContent = `Pose ${i} of ${N}, matched ${matched}`
  }
  const good = (): void => { matched++; next() }
  const stopCam = cam(host, useCam, (lm) => {
    if (!ok(lm, ...cur[1])) return
    if (!cur[2](lm, wOf(lm))) { since = 0; r.style.setProperty('--p', '0'); return }
    if (!since) since = Date.now()
    const p = (Date.now() - since) / need
    r.style.setProperty('--p', String(Math.min(100, p * 100)))
    if (p >= 1) good()
  })
  $(host, '#ok').addEventListener('click', good)
  $(host, '#skip').addEventListener('click', next)
  next()
  const iv = window.setInterval(() => {
    const left = Math.ceil(limit - (Date.now() - t0) / 1000)
    $(host, '#t').textContent = String(Math.max(0, left))
    if (left <= 0) next()
  }, 250)
  return () => { clearInterval(iv); stopCam() }
}
