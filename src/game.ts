// Pass It Down / 层层传导: a Newton's cradle on an office desk, five chrome balls with the org chart on sticky notes.
// Pull an end ball (or several) out along its arc and let go; the push passes through the middle and throws out the
// far end. The model is model.ts; this file draws it and takes the finger.
//
// Two canvases: the still room (scene.ts, drawn once per resize) and a transparent one over it, of which only a band
// (cradle y 330 to 712, plus the thermos's steam) is cleared and redrawn each frame: strings, shadows, balls, notes,
// flash, steam. The cradle is drawn in cradle units (view.ts). A `?shot=` still is a model state set up in code (and,
// for out1, stepped from pull1 at 960 Hz), not a timed capture.
import { BALL_Y, Cradle, DEG, HZ, N, R, RAIL_Y, XS, L as LEN } from './model'
import { type Material, type Sprite, bakeBall } from './chrome'
import { CUP_TOP, SLAB_TOP, drawRoom, rng } from './scene'
import { NOTE_UP, type NoteSprite, bakeNote } from './notes'
import { BAND, BASE_Y, CUP, type Layout, PAD, layout } from './view'
import { sound } from './sound'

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
  const rot = 0.3 + 0.4 * t + 0.5 * Math.sin(t * 4)
  return { x, y, rot }
}
/** the fallen note comes to rest on the desk just in front of the slab (cradle units) */
const FLOOR = 668

export interface ClackInfo {
  /** closing speed, rad/s */
  w: number
  /** a landing on the last ball (counted at most once per 0.2 s) */
  landed: boolean
}

export interface GameHooks {
  onReady(): void
  onFirst?(): void
  /** k balls let go from side `side` at `deg` degrees */
  onRelease?(k: number, side: 'l' | 'r', deg: number): void
  onClack?(c: ClackInfo): void
  /** after a release: the far ball is at the top of its first swing out (degrees); the share snapshot */
  onSwingOut?(deg: number): void
  /** the clacking stopped 1.1 s ago and they still swing together */
  onUnison?(): void
  /** a short tap on a ball (index) that was at rest */
  onTapBall?(i: number): void
  onTapPad?(): void
  onTapCup?(): void
}

/** a CSS-px point on the screen, or null */
export type At = () => readonly [number, number] | null

export interface GameApi {
  /** the five labels in force (the last one is the current stage's) */
  setLabels(labels: string[]): void
  /** the last note comes off and falls onto the slab, where it stays */
  dropNote(): void
  /** a new last note is pressed on */
  pressNote(label: string): void
  /** where the fallen note lies, or the last ball (CSS px) */
  noteAt: At
  ballAt(i: number): At
  padAt: At
  cupAt: At
  /** the thermos's goji berries bob and the steam puffs */
  stirCup(): void
  snapshot(): HTMLCanvasElement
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
  /** the last note: on, falling (since clock time; it lands and lies on the slab), or pressed on at `at` */
  let lastNote: { state: 'on' | 'falling'; at: number } = { state: 'on', at: -9 }
  let clock = 0
  let shiverUntil = -1
  let flash: { x: number; y: number; at: number } | null = null
  let held: { g: number; dir: -1 | 0 | 1; x0: number; off: number; moved: boolean; at: number; wasStill: boolean } | null = null
  let lastClackT = -9
  let unisonDone = true
  /** after a release: waiting for the far ball's first swing out (index, and its side) */
  let watchOut: { i: number; hit: boolean } | null = null
  let cupAt = -9
  const frameMs: number[] = []

  function bakeSprites() {
    const s = L.ck * L.dpr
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
    const s = L.ck * L.dpr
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
      case 'og':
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
        lastNote = { state: 'falling', at: -0.6 }
        break
    }
  }

  // ---- geometry ----
  const bx = (i: number) => XS[i] + LEN * Math.sin(cr.th[i])
  const by = (i: number) => RAIL_Y + LEN * Math.cos(cr.th[i])
  /** cradle units -> CSS px */
  const csx = (x: number) => L.cox + x * L.ck
  const csy = (y: number) => L.coy + y * L.ck
  /** the falling (or fallen) note's pose, cradle units */
  function fallen(t: number) {
    // it stops where it reaches the desk, in the pose it had then
    const y0 = BALL_Y - NOTE_UP
    const land = (5 + Math.sqrt(25 + 260 * (FLOOR - y0))) / 260
    const p = fallPose(Math.min(t, land))
    return { x: XS[N - 1] + p.x, y: y0 + p.y, rot: p.rot, down: t >= land }
  }

  function draw() {
    if (!ball || !sprite) return
    const { dpr, ck, cox, coy } = L
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const yA = Math.max(0, Math.floor(Math.min(csy(BAND.y0), L.oy + (CUP_TOP - 70) * L.k) * dpr))
    const yB = Math.min(fx.height, Math.ceil(csy(BAND.y1) * dpr))
    ctx.clearRect(0, yA, fx.width, yB - yA)
    steam()
    ctx.setTransform(dpr * ck, 0, 0, dpr * ck, dpr * cox, dpr * coy)
    const shiver = !REDUCED && clock < shiverUntil ? 0.6 * Math.sin(clock * 900) : 0
    const X: number[] = []
    const Y: number[] = []
    for (let i = 0; i < N; i++) {
      const moving = cr.th[i] !== 0 || cr.om[i] !== 0
      X[i] = bx(i) + (moving ? 0 : shiver * (i % 2 ? 1 : -1))
      Y[i] = by(i)
    }
    // soft shadows on the slab's top face, under each ball (fainter and wider as it rises)
    const shY = (SLAB_TOP + BASE_Y) / 2
    for (let i = 0; i < N; i++) {
      const lift = shY - (Y[i] + R)
      const a = 0.62 * Math.max(0, 1 - (lift - 60) / 90)
      if (a <= 0.01) continue
      const rx = 17 + lift * 0.06
      const g = ctx.createRadialGradient(X[i], shY, 1, X[i], shY, rx)
      g.addColorStop(0, `rgba(10,6,4,${a})`)
      g.addColorStop(1, 'rgba(10,6,4,0)')
      ctx.fillStyle = g
      ctx.save()
      ctx.translate(X[i], shY)
      ctx.scale(1, 0.16)
      ctx.translate(-X[i], -shY)
      ctx.fillRect(X[i] - rx, shY - rx, 2 * rx, 2 * rx)
      ctx.restore()
    }
    // strings: 1 px, straight and taut, two per ball in a narrow V
    ctx.lineWidth = 1 / ck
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
    // a fallen note lies on the slab, behind the balls' feet
    if (lastNote.state === 'falling' && notes[N - 1]) {
      const p = fallen(clock - lastNote.at)
      if (p.down) noteAt(notes[N - 1]!, p.x, p.y, p.rot)
    }
    // the balls, drawn 1:1 from the baked sprite, snapped to the device grid
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const half = sprite.size / 2
    for (let i = 0; i < N; i++) {
      const px = (cox + X[i] * ck) * dpr - half
      const py = (coy + Y[i] * ck) * dpr - half
      ctx.drawImage(ball, Math.round(px), Math.round(py))
    }
    ctx.setTransform(dpr * ck, 0, 0, dpr * ck, dpr * cox, dpr * coy)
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
    // notes, on the strings 46 px above each ball's centre, lagging their strings a little; they flutter on a clack
    const flutter = !REDUCED && clock < shiverUntil + 0.15 ? 0.03 * Math.sin(clock * 70) : 0
    for (let i = 0; i < N; i++) {
      const n = notes[i]
      if (!n) continue
      const s = Math.sin(cr.th[i])
      const c = Math.cos(cr.th[i])
      let nx = X[i] - NOTE_UP * s
      let ny = Y[i] - NOTE_UP * c
      let rot = cr.th[i] - NOTE_LAG * cr.om[i] * (REDUCED ? 0 : 1) + flutter * (i % 2 ? 1 : -1)
      if (i === N - 1) {
        if (lastNote.state === 'falling') {
          const p = fallen(clock - lastNote.at)
          if (p.down) continue
          ;({ x: nx, y: ny, rot } = p)
        } else {
          // pressed on: a short squash as it is pressed round the strings
          const u = clock - lastNote.at
          if (u < 0.18) rot += 0.08 * Math.sin(u * 40) * (1 - u / 0.18)
        }
      }
      noteAt(n, nx, ny, rot)
    }
  }

  function noteAt(n: NoteSprite, x: number, y: number, rot: number) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, csx(x) * L.dpr, csy(y) * L.dpr)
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
        ctx.lineWidth = 1 / L.ck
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

  /** the thermos's steam (room units); a tap puffs it up */
  function steam() {
    const { dpr, k, ox, oy } = L
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
    const t = SHOT ? 1.3 : clock
    const puff = Math.max(0, 1 - (clock - cupAt) / 1.6)
    const x = CUP.x
    const y = CUP_TOP
    ctx.save()
    ctx.lineCap = 'round'
    for (let j = 0; j < 3; j++) {
      const ph = t * 0.9 + j * 2.1
      const sw = 4 + 2 * Math.sin(ph * 0.7) + 5 * puff
      const top = 40 + j * 4 + 22 * puff
      ctx.beginPath()
      ctx.moveTo(x - 6 + j * 6, y - 2)
      ctx.bezierCurveTo(x - 6 + j * 6 + sw, y - top * 0.35, x - 6 + j * 6 - sw, y - top * 0.65, x - 4 + j * 5 + sw * 0.6, y - top)
      ctx.strokeStyle = `rgba(220,228,236,${0.05 + 0.05 * puff})`
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.strokeStyle = `rgba(230,236,242,${0.07 + 0.06 * puff})`
      ctx.lineWidth = 2
      ctx.stroke()
    }
    // the goji berries bob after a tap
    if (puff > 0) {
      const b = Math.sin((clock - cupAt) * 14) * puff
      for (const [dx, ph] of [[-9, 0], [-2, 1.3], [6, 2.2], [11, 0.7]]) {
        ctx.fillStyle = 'rgba(70,45,16,0.9)'
        ctx.fillRect(x + dx - 3, y + 3.6, 6, 1.8)
        ctx.fillStyle = '#C8321E'
        ctx.beginPath()
        ctx.ellipse(x + dx, y + 4.4 - 0.9 * b * Math.cos(ph), 2.6, 1.4, 0.2 * b, 0, Math.PI * 2)
        ctx.fill()
      }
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
      const landings = cr.landings
      for (let s = 0; s < steps; s++) {
        cr.step()
        if (watchOut) {
          const i = watchOut.i
          if (cr.clacks && !watchOut.hit) watchOut.hit = true
          const outward = i === N - 1 ? cr.om[i] <= 0 && cr.th[i] > 0 : cr.om[i] >= 0 && cr.th[i] < 0
          if (watchOut.hit && outward) {
            const deg = Math.abs(cr.th[i]) / DEG
            watchOut = null
            // draw this frame's state first, so the snapshot shows the top of the swing
            draw()
            hooks.onSwingOut?.(deg)
          }
        }
      }
      const landed = cr.landings - landings
      let li = 0
      for (const ev of cr.events) {
        const pair = 31 - Math.clz32(ev.pairs)
        const cx = (bx(pair) + bx(pair + 1)) / 2
        const isLanding = ev.last && li < landed
        if (isLanding) li++
        hooks.onClack?.({ w: ev.w, landed: isLanding })
        lastClackT = clock
        unisonDone = false
        shiverUntil = clock + SHIVER_S
        flash = { x: cx, y: (by(pair) + by(pair + 1)) / 2, at: clock }
      }
      cr.events.length = 0
      // the clacking has stopped for 1.1 s and they are still swinging together
      if (!unisonDone && !cr.still && clock - lastClackT > 1.1) {
        unisonDone = true
        hooks.onUnison?.()
      }
      if (cr.still) unisonDone = true
    }
    draw()
    // the whole frame: the model's steps and the drawing
    frameMs.push(performance.now() - t0)
    if (frameMs.length > 600) frameMs.splice(0, 300)
    raf = requestAnimationFrame(tick)
  }

  // ---- the finger ----
  const toCradle = (e: PointerEvent) => [(e.clientX - L.cox) / L.ck, (e.clientY - L.coy) / L.ck] as const
  const toRoom = (e: PointerEvent) => [(e.clientX - L.ox) / L.k, (e.clientY - L.oy) / L.k] as const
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
    sound.unlock()
    const [x, y] = toCradle(e)
    let best = -1
    let bd = 44
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(x - bx(i), y - by(i))
      if (d < bd) [best, bd] = [i, d]
    }
    if (best < 0) {
      const [rx, ry] = toRoom(e)
      if (Math.abs(rx - PAD.x) < 40 && Math.abs(ry - PAD.y) < 28) hooks.onTapPad?.()
      else if (Math.abs(rx - CUP.x) < 30 && ry > CUP_TOP - 24 && ry < CUP.y + 8) {
        cupAt = clock
        hooks.onTapCup?.()
      }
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
    const [x] = toCradle(e)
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
    let k = 0
    let a = 0
    for (let i = 0; i < N; i++) if (cr.held[i]) [k, a] = [k + 1, cr.th[i]]
    cr.release()
    if (!h.moved && h.wasStill && performance.now() - h.at < 400) {
      for (let i = 0; i < N; i++) cr.th[i] = cr.om[i] = 0
      hooks.onTapBall?.(h.g)
      return
    }
    if (k && Math.abs(a) > 1.5 * DEG) {
      watchOut = { i: a < 0 ? N - 1 : 0, hit: false }
      hooks.onRelease?.(k, a < 0 ? 'l' : 'r', Math.round(Math.abs(a) / DEG))
    }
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
      watchOut = { i: side === 'l' ? N - 1 : 0, hit: false }
      hooks.onRelease?.(k, side, deg)
    },
  }

  const pt = (x: number, y: number) => [csx(x), csy(y)] as const
  return {
    setLabels(l) {
      labels = l.slice()
      bakeNotes()
    },
    dropNote() {
      lastNote = { state: 'falling', at: clock }
    },
    pressNote(label) {
      labels[N - 1] = label
      lastNote = { state: 'on', at: clock }
      bakeNotes()
    },
    noteAt: () => {
      if (lastNote.state !== 'falling') return pt(bx(N - 1), by(N - 1) - NOTE_UP)
      const p = fallen(clock - lastNote.at)
      return pt(p.x, p.y)
    },
    ballAt: (i) => () => pt(bx(i), by(i)),
    padAt: () => [L.ox + PAD.x * L.k, L.oy + (PAD.y - 10) * L.k] as const,
    cupAt: () => [L.ox + CUP.x * L.k, L.oy + CUP_TOP * L.k] as const,
    stirCup() {
      cupAt = clock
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
