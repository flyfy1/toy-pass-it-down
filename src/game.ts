// Pass It Down / 层层传导: a Newton's cradle on an office desk, five chrome balls with the org chart on sticky notes.
// Pull an end ball (or several) out along its arc and let go; the push passes through the middle and throws out the
// far end. The model is model.ts; this file draws it and takes the finger.
//
// Two canvases: the still room (scene.ts, drawn once per resize) and a transparent one over it, of which only the
// band from design y 330 to 712 is cleared and redrawn each frame: strings, shadows, balls, notes, flash, steam.
// A `?shot=` still is a model state set up in code (and, for out1, stepped from pull1 at 960 Hz), not a timed capture.
import { BALL_Y, Cradle, DEG, HZ, N, R, RAIL_Y, XS, L as LEN } from './model'
import { type Material, type Sprite, bakeBall } from './chrome'
import { CUP_TOP, drawRoom, rng } from './scene'
import { NOTE_H, NOTE_UP, type NoteSprite, bakeNote } from './notes'
import { BAND, BASE_Y, CUP, type Layout, PAD, layout } from './view'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
if (Q.has('seed') && (import.meta.env.DEV || SHOT)) Math.random = rng(Number(Q.get('seed')) || 1)
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const SHIVER_S = 0.06
const FLASH_S = 2 / 60
/** a note's angle is its strings' minus this times the rate (it lags, as paper does) */
const NOTE_LAG = 0.03
/** a falling note: its pose t seconds after it let go */
export function fallPose(t: number) {
  const y = 0.5 * 520 * t * t - 10 * t
  const x = 14 * Math.sin(t * 5.5) + 10 * t
  const rot = 0.25 + 1.9 * t + 0.35 * Math.sin(t * 7)
  return { x, y, rot }
}

export interface ClackInfo {
  /** closing speed, rad/s */
  w: number
  last: boolean
  /** design x of the contact point */
  x: number
}

export interface GameHooks {
  onReady(): void
  onFirst?(): void
  /** k balls let go from side `side` at `deg` degrees */
  onRelease?(k: number, side: 'l' | 'r', deg: number): void
  onClack?(c: ClackInfo): void
  /** the clacking has stopped and they still swing: the five sway together */
  onUnison?(): void
  /** a short tap on a ball (index) that was at rest */
  onTapBall?(i: number): void
  onTapPad?(): void
  onTapCup?(): void
}

export interface GameApi {
  /** the five labels in force (the last one is the current stage's) */
  setLabels(labels: string[]): void
  /** the last note comes off (it falls) */
  dropNote(): void
  /** a new last note is pressed on */
  pressNote(label: string): void
  snapshot(): HTMLCanvasElement
  /** the five balls' angles, degrees (for the stills' log) */
  angles(): number[]
  dispose(): void
}

export function startGame(host: HTMLElement, hooks: GameHooks, labels0: string[], slogan: string[], cjk: boolean): GameApi {
  const bg = document.createElement('canvas')
  const fx = document.createElement('canvas')
  for (const c of [bg, fx]) {
    c.style.position = 'fixed'
    c.style.left = '0'
    c.style.top = '0'
    host.appendChild(c)
  }
  fx.style.touchAction = 'none'
  const bctx = bg.getContext('2d', { alpha: false })!
  const ctx = fx.getContext('2d')!
  const mat: Material = Q.get('mat') === 'steel' ? 'steel' : 'chrome'

  let L: Layout = layout(innerWidth, innerHeight, 1)
  let ball: HTMLCanvasElement | null = null
  let sprite: Sprite | null = null
  let labels = labels0.slice()
  let notes: (NoteSprite | null)[] = []
  const cr = new Cradle()
  /** the last note: on, falling (since clock time), or off */
  let lastNote: { state: 'on' | 'falling' | 'off'; at: number; label: string } = { state: 'on', at: 0, label: labels[N - 1] }
  let clock = 0
  let shiverUntil = -1
  let flash: { x: number; y: number; at: number } | null = null
  let held: { g: number; dir: -1 | 0 | 1; x0: number; off: number; moved: boolean; at: number; wasStill: boolean } | null = null
  let swinging = false
  let lastClackT = -9
  let unisonDone = true
  const frameMs: number[] = []

  function bakeSprites() {
    const s = L.k * L.dpr
    const diam = Math.round(2 * R * s)
    sprite = bakeBall(diam, mat)
    ball = document.createElement('canvas')
    ball.width = ball.height = sprite.size
    const bc = ball.getContext('2d')!
    const img = bc.createImageData(sprite.size, sprite.size)
    img.data.set(sprite.data)
    bc.putImageData(img, 0, 0)
    bakeNotes()
  }
  function bakeNotes() {
    const s = L.k * L.dpr
    notes = labels.map((t, i) => bakeNote(t, i === N - 1, s, i + 1))
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    L = layout(innerWidth, innerHeight, dpr)
    for (const c of [bg, fx]) {
      c.width = Math.round(L.W * dpr)
      c.height = Math.round(L.H * dpr)
      c.style.width = L.W + 'px'
      c.style.height = L.H + 'px'
    }
    bctx.setTransform(dpr * L.k, 0, 0, dpr * L.k, dpr * L.ox, dpr * L.oy)
    drawRoom(bctx, L, slogan, cjk)
    bakeSprites()
    draw()
  }

  // ---- the scripted stills ----
  const stage0 = () => {
    const a = L.maxPull
    switch (SHOT) {
      case 'pull1':
        cr.hold(0, 0, -a)
        break
      case 'pull3':
        cr.hold(0, 2, -a)
        break
      case 'card':
      case 'out1': {
        cr.hold(0, 0, -a)
        cr.release()
        // step at 960 Hz to the top of ball 5's first swing out
        let hit = false
        for (let i = 0; i < 5 * HZ; i++) {
          cr.step()
          if (cr.clacks) hit = true
          if (hit && cr.om[N - 1] <= 0) break
        }
        cr.events.length = 0
        console.log('out1', cr.t.toFixed(4), 's after release:', [...cr.th].map((v) => (v / DEG).toFixed(2)).join(', '))
        break
      }
      case 'sway':
        for (let i = 0; i < N; i++) {
          cr.th[i] = 6 * DEG
          cr.om[i] = -0.6
        }
        break
      case 'fall':
        // clear of the ball, a little more than halfway down to the base
        lastNote = { state: 'falling', at: -0.6, label: labels[N - 1] }
        break
    }
  }

  // ---- drawing ----
  const bx = (i: number) => XS[i] + LEN * Math.sin(cr.th[i])
  const by = (i: number) => RAIL_Y + LEN * Math.cos(cr.th[i])

  function draw() {
    if (!ball || !sprite) return
    const { dpr, k, ox, oy } = L
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const yA = Math.max(0, Math.floor((oy + BAND.y0 * k) * dpr))
    const yB = Math.min(fx.height, Math.ceil((oy + BAND.y1 * k) * dpr))
    ctx.clearRect(0, yA, fx.width, yB - yA)
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
    const shiver = !REDUCED && clock < shiverUntil ? 0.6 * Math.sin(clock * 900) : 0
    const X: number[] = []
    const Y: number[] = []
    const moving: boolean[] = []
    for (let i = 0; i < N; i++) {
      moving[i] = cr.th[i] !== 0 || cr.om[i] !== 0
      X[i] = bx(i) + (moving[i] ? 0 : shiver * (i % 2 ? 1 : -1))
      Y[i] = by(i)
    }
    // soft shadows on the base, under each ball (fainter and wider as it rises)
    for (let i = 0; i < N; i++) {
      const lift = BASE_Y - (Y[i] + R)
      const a = 0.42 * Math.max(0, 1 - (lift - 60) / 90)
      const g = ctx.createRadialGradient(X[i], BASE_Y + 1, 1, X[i], BASE_Y + 1, 20 + lift * 0.08)
      g.addColorStop(0, `rgba(0,0,0,${a})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.save()
      ctx.translate(X[i], BASE_Y + 1)
      ctx.scale(1, 0.18)
      ctx.translate(-X[i], -(BASE_Y + 1))
      ctx.fillRect(X[i] - 30, BASE_Y - 30, 60, 60)
      ctx.restore()
    }
    // strings: 1 px, straight and taut, two per ball in a narrow V
    ctx.lineWidth = 1 / k
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.beginPath()
    for (let i = 0; i < N; i++) {
      const s = Math.sin(cr.th[i])
      const c = Math.cos(cr.th[i])
      const ex = X[i] - (R + 1.5) * s
      const ey = Y[i] - (R + 1.5) * c
      ctx.moveTo(XS[i] - 6, RAIL_Y + 1.5)
      ctx.lineTo(ex, ey)
      ctx.moveTo(XS[i] + 6, RAIL_Y + 1.5)
      ctx.lineTo(ex, ey)
    }
    ctx.stroke()
    // the balls, drawn 1:1 from the baked sprite, snapped to the device grid
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const half = sprite.size / 2
    for (let i = 0; i < N; i++) {
      const px = (ox + X[i] * k) * dpr - half
      const py = (oy + Y[i] * k) * dpr - half
      ctx.drawImage(ball, Math.round(px), Math.round(py))
    }
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
    // the eyelets on top, where the strings meet
    for (let i = 0; i < N; i++) {
      const s = Math.sin(cr.th[i])
      const c = Math.cos(cr.th[i])
      const ex = X[i] - (R + 0.6) * s
      const ey = Y[i] - (R + 0.6) * c
      ctx.fillStyle = '#20262B'
      ctx.beginPath()
      ctx.ellipse(ex, ey, 2.4, 1.6, cr.th[i], 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(240,244,248,0.9)'
      ctx.fillRect(ex - 1.2, ey - 1.2, 1.4, 0.7)
    }
    if (mat === 'chrome') lenses(X, Y)
    contacts(X, Y)
    // flash at the contact point
    if (flash && !REDUCED && clock - flash.at < FLASH_S) {
      const g = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, 4)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.4, 'rgba(255,255,255,0.5)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(flash.x - 4, flash.y - 4, 8, 8)
    }
    // notes, on the strings 46 px above each ball's centre, lagging their strings a little
    for (let i = 0; i < N; i++) {
      const n = notes[i]
      if (!n) continue
      const a = cr.th[i] - NOTE_LAG * cr.om[i] * (REDUCED ? 0 : 1)
      const s = Math.sin(cr.th[i])
      const c = Math.cos(cr.th[i])
      let nx = X[i] - NOTE_UP * s
      let ny = Y[i] - NOTE_UP * c
      let rot = a
      if (i === N - 1 && lastNote.state !== 'on') {
        if (lastNote.state === 'off') continue
        const p = fallPose(clock - lastNote.at)
        // where it was when it let go (the ball at rest, for the stills), then falling free; it stops on the base
        nx = XS[i] + p.x
        ny = Math.min(BASE_Y - NOTE_H / 2 + 4, BALL_Y - NOTE_UP + p.y)
        rot = p.rot
      }
      noteAt(n, nx, ny, rot)
    }
    steam()
  }

  function noteAt(n: NoteSprite, x: number, y: number, rot: number) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, (L.ox + x * L.k) * L.dpr, (L.oy + y * L.k) * L.dpr)
    ctx.rotate(rot)
    ctx.drawImage(n.canvas, -n.canvas.width / 2, -n.canvas.height / 2)
    ctx.restore()
  }

  /** each neighbour, reflected: a dark lens on the facing side, with a light line down its middle */
  function lenses(X: number[], Y: number[]) {
    for (let i = 0; i < N; i++)
      for (const j of [i - 1, i + 1]) {
        if (j < 0 || j >= N) continue
        const dx = X[j] - X[i]
        const dy = Y[j] - Y[i]
        const d = Math.hypot(dx, dy)
        if (d >= 2.6 * R) continue
        const a = 0.55 * Math.min(1, Math.max(0, (2.6 * R - d) / (0.6 * R)))
        if (a <= 0.01) continue
        const ux = dx / d
        const uy = dy / d
        const cx = X[i] + 0.78 * R * ux
        const cy = Y[i] + 0.78 * R * uy
        const ang = Math.atan2(uy, ux)
        ctx.save()
        ctx.beginPath()
        ctx.arc(X[i], Y[i], R - 0.3, 0, Math.PI * 2)
        ctx.clip()
        ctx.translate(cx, cy)
        ctx.rotate(ang)
        // the neighbour is itself a mirror: its reflection carries a light top and a dark bottom
        const g = ctx.createLinearGradient(0, -0.55 * R, 0, 0.55 * R)
        g.addColorStop(0, `rgba(40,46,52,${a * 0.75})`)
        g.addColorStop(0.42, `rgba(14,17,20,${a})`)
        g.addColorStop(0.58, `rgba(10,8,6,${a})`)
        g.addColorStop(1, `rgba(20,14,10,${a * 0.85})`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(0, 0, 0.11 * R, 0.55 * R, 0, 0, Math.PI * 2)
        ctx.fill()
        // the neighbour's own bright ceiling, squeezed to a line
        ctx.strokeStyle = `rgba(235,242,248,${a * 0.8})`
        ctx.lineWidth = 1 / L.k
        ctx.beginPath()
        ctx.moveTo(0, -0.42 * R)
        ctx.quadraticCurveTo(-0.02 * R, -0.1 * R, 0, 0.05 * R)
        ctx.stroke()
        ctx.restore()
      }
  }

  /** between two touching balls, a small dark wedge of contact shadow */
  function contacts(X: number[], Y: number[]) {
    for (let i = 0; i < N - 1; i++) {
      const d = Math.hypot(X[i + 1] - X[i], Y[i + 1] - Y[i])
      if (d > 2 * R + 1.2) continue
      const cx = (X[i] + X[i + 1]) / 2
      const cy = (Y[i] + Y[i + 1]) / 2
      const ang = Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i])
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(ang)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 7)
      g.addColorStop(0, 'rgba(0,0,0,0.85)')
      g.addColorStop(0.35, 'rgba(0,0,0,0.4)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(-1.5, -7)
      ctx.lineTo(1.5, -7)
      ctx.lineTo(0.2, 0)
      ctx.lineTo(1.5, 7)
      ctx.lineTo(-1.5, 7)
      ctx.lineTo(-0.2, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
  }

  function steam() {
    const t = SHOT ? 1.3 : clock
    const x = CUP.x
    const y = CUP_TOP
    ctx.save()
    ctx.lineCap = 'round'
    for (let j = 0; j < 3; j++) {
      const ph = t * 0.9 + j * 2.1
      const sw = 4 + 2 * Math.sin(ph * 0.7)
      ctx.beginPath()
      ctx.moveTo(x - 6 + j * 6, y - 2)
      ctx.bezierCurveTo(x - 6 + j * 6 + sw, y - 14, x - 6 + j * 6 - sw, y - 26, x - 4 + j * 5 + sw * 0.6, y - 40 - j * 4)
      ctx.strokeStyle = 'rgba(220,228,236,0.05)'
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.strokeStyle = 'rgba(230,236,242,0.07)'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.restore()
  }

  // ---- the loop ----
  let raf = 0
  let last = performance.now()
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const t0 = performance.now()
    if (!SHOT) {
      clock += dt
      const steps = Math.round(dt * HZ)
      for (let s = 0; s < steps; s++) {
        cr.step()
      }
      for (const ev of cr.events) {
        const pair = 31 - Math.clz32(ev.pairs)
        const cx = (bx(pair) + bx(pair + 1)) / 2
        hooks.onClack?.({ w: ev.w, last: ev.last, x: cx })
        lastClackT = clock
        unisonDone = false
        if (ev.w > 0.35) {
          shiverUntil = clock + SHIVER_S
          flash = { x: cx, y: (by(pair) + by(pair + 1)) / 2, at: clock }
        }
      }
      cr.events.length = 0
      // the clacking has stopped for 1.1 s and they are still swinging together
      swinging = !cr.still
      if (!unisonDone && swinging && clock - lastClackT > 1.1) {
        unisonDone = true
        hooks.onUnison?.()
      }
    }
    draw()
    // the whole frame: the model's steps and the drawing
    frameMs.push(performance.now() - t0)
    if (frameMs.length > 600) frameMs.splice(0, 300)
    raf = requestAnimationFrame(tick)
  }

  // ---- the finger ----
  const toDesign = (e: PointerEvent) => [(e.clientX - L.ox) / L.k, (e.clientY - L.oy) / L.k] as const
  const angleFor = (g: number, x: number) => Math.asin(Math.max(-1, Math.min(1, (x - XS[g]) / LEN)))
  function setHold(x: number) {
    if (!held || !held.dir) return
    let a = angleFor(held.g, x - held.off)
    a = held.dir < 0 ? Math.max(-L.maxPull, Math.min(0, a)) : Math.min(L.maxPull, Math.max(0, a))
    if (held.dir < 0) cr.hold(0, held.g, a)
    else cr.hold(held.g, N - 1, a)
  }
  const onDown = (e: PointerEvent) => {
    if (SHOT) return
    const [x, y] = toDesign(e)
    let best = -1
    let bd = 44
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(x - bx(i), y - by(i))
      if (d < bd) [best, bd] = [i, d]
    }
    if (best < 0) {
      if (Math.abs(x - PAD.x) < 44 && Math.abs(y - PAD.y) < 30) hooks.onTapPad?.()
      else if (Math.abs(x - CUP.x) < 34 && y > CUP_TOP - 30 && y < CUP.y + 10) hooks.onTapCup?.()
      return
    }
    fx.setPointerCapture(e.pointerId)
    hooks.onFirst?.()
    const dir: -1 | 0 | 1 = best < 2 ? -1 : best > 2 ? 1 : 0
    held = { g: best, dir, x0: x, off: x - bx(best), moved: false, at: performance.now(), wasStill: cr.still }
    // it stills what it catches
    if (dir) setHold(x)
  }
  const onMove = (e: PointerEvent) => {
    if (!held) return
    const [x] = toDesign(e)
    if (Math.abs(x - held.x0) > 8) held.moved = true
    if (!held.dir) {
      if (Math.abs(x - held.x0) < 8) return
      held.dir = x < held.x0 ? -1 : 1
    }
    setHold(x)
  }
  const onUp = () => {
    if (!held) return
    const h = held
    held = null
    const anyHeld = cr.held.some((v) => v)
    let k = 0
    let a = 0
    for (let i = 0; i < N; i++) if (cr.held[i]) [k, a] = [k + 1, cr.th[i]]
    cr.release()
    if (!h.moved && h.wasStill && performance.now() - h.at < 400) {
      hooks.onTapBall?.(h.g)
      return
    }
    if (anyHeld && Math.abs(a) > 1.5 * DEG) hooks.onRelease?.(k, a < 0 ? 'l' : 'r', Math.round(Math.abs(a) / DEG))
  }
  fx.addEventListener('pointerdown', onDown)
  fx.addEventListener('pointermove', onMove)
  fx.addEventListener('pointerup', onUp)
  fx.addEventListener('pointercancel', onUp)
  const noMenu = (e: Event) => e.preventDefault()
  fx.addEventListener('contextmenu', noMenu)
  window.addEventListener('resize', resize)

  resize()
  stage0()
  // the label font, then the first frame
  const font = new FontFace('Caveat Clack', `url(${import.meta.env.BASE_URL}fonts/caveat-600-latin.woff2) format("woff2")`, { weight: '600' })
  const fontReady = font
    .load()
    .then((f) => document.fonts.add(f))
    .catch(() => {})
  void Promise.race([Promise.all([fontReady, document.fonts.ready]), new Promise((r) => setTimeout(r, 1500))]).then(() => {
    resize()
    raf = requestAnimationFrame(tick)
    requestAnimationFrame(() => hooks.onReady())
  })

  // exposed for the perf script and the stills
  ;(window as unknown as { __clack: unknown }).__clack = {
    frameMs,
    cr,
    release(k: number, side: 'l' | 'r', deg: number) {
      if (side === 'l') cr.hold(0, k - 1, -deg * DEG)
      else cr.hold(N - k, N - 1, deg * DEG)
      cr.release()
    },
  }

  return {
    setLabels(l) {
      labels = l.slice()
      if (lastNote.state === 'on') lastNote.label = labels[N - 1]
      bakeNotes()
    },
    dropNote() {
      lastNote = { state: 'falling', at: clock, label: labels[N - 1] }
    },
    pressNote(label) {
      labels[N - 1] = label
      lastNote = { state: 'on', at: clock, label }
      bakeNotes()
    },
    snapshot() {
      const c = document.createElement('canvas')
      c.width = fx.width
      c.height = fx.height
      const x = c.getContext('2d')!
      x.drawImage(bg, 0, 0)
      x.drawImage(fx, 0, 0)
      return c
    },
    angles: () => [...cr.th].map((v) => v / DEG),
    dispose() {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      fx.removeEventListener('pointerdown', onDown)
      fx.removeEventListener('pointermove', onMove)
      fx.removeEventListener('pointerup', onUp)
      fx.removeEventListener('pointercancel', onUp)
      fx.removeEventListener('contextmenu', noMenu)
      host.removeChild(bg)
      host.removeChild(fx)
    },
  }
}
