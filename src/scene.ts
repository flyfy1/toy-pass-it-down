// The still room (spec section 4, "The rest"): an office desk after hours, cool and dim, seen from the front at desk
// height. Wall with a window glow from the left and a framed slogan; the cradle's frame (chrome rail and posts on a
// black walnut slab); a dark walnut desk with a sticky-note pad and marker, a steel thermos with goji berries, and
// the edge of a keyboard. Drawn once per resize, in design units.
import { BASE_Y, CUP, DESK_Y, type Layout, PAD, RAIL } from './view'

/** repeatable noise for the stills */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const LABEL_FONT_ZH = '"Kaiti SC","STKaiti","KaiTi","BiauKai","Noto Serif SC",serif'
export const LABEL_FONT_LATIN = '"Caveat Clack","Bradley Hand","Segoe Print","Chalkboard SE","Marker Felt",cursive'
export const isCJK = (s: string) => /[　-鿿가-힯＀-￯]/.test(s)

/** the chrome banding across a rod `w` wide: light, dark, light (the same room the balls reflect, edge-on) */
function rodStops(g: CanvasGradient) {
  g.addColorStop(0, '#5C666F')
  g.addColorStop(0.18, '#F4F7FA')
  g.addColorStop(0.42, '#C9D1D8')
  g.addColorStop(0.56, '#151A1F')
  g.addColorStop(0.7, '#6B5446')
  g.addColorStop(0.88, '#2C221B')
  g.addColorStop(1, '#0E0B09')
}

export function drawRoom(c: CanvasRenderingContext2D, L: Layout, slogan: string[], cjk: boolean) {
  const { x0, x1, y0, y1 } = L
  const w = x1 - x0
  const D = L.desk
  // ---- wall ----
  let g = c.createLinearGradient(0, y0, 0, D)
  g.addColorStop(0, '#2A3138')
  g.addColorStop(1, '#1E242A')
  c.fillStyle = g
  c.fillRect(x0, y0, w, D - y0)
  // the window's glow, off to the left
  g = c.createRadialGradient(x0 - 60, 330, 10, x0 - 60, 330, 420)
  g.addColorStop(0, 'rgba(126,152,186,0.34)')
  g.addColorStop(0.45, 'rgba(96,120,150,0.12)')
  g.addColorStop(1, 'rgba(96,120,150,0)')
  c.fillStyle = g
  c.fillRect(x0, y0, w, D - y0)
  // the cradle lights the wall behind it a little
  g = c.createRadialGradient(195, D - 150, 20, 195, D - 150, 260)
  g.addColorStop(0, 'rgba(200,215,230,0.07)')
  g.addColorStop(1, 'rgba(200,215,230,0)')
  c.fillStyle = g
  c.fillRect(x0, y0, w, D - y0)
  if (!L.og) drawSlogan(c, L, slogan, cjk)

  // ---- desk ----
  g = c.createLinearGradient(0, D, 0, y1)
  g.addColorStop(0, '#4A372B')
  g.addColorStop(0.08, '#3B2A20')
  g.addColorStop(1, '#22170F')
  c.fillStyle = g
  c.fillRect(x0, D, w, y1 - D)
  // grain: long faint streaks across the whole width
  const r = rng(11)
  c.lineWidth = 0.6
  const n = Math.round(46 * Math.max(1, w / 390))
  for (let i = 0; i < n; i++) {
    const yy = D + 3 + Math.pow(r(), 1.4) * (y1 - D)
    c.strokeStyle = r() < 0.5 ? 'rgba(20,12,8,0.35)' : 'rgba(110,80,58,0.18)'
    c.beginPath()
    const xa = x0 + r() * w - 160
    c.moveTo(xa, yy)
    c.bezierCurveTo(xa + 80, yy + r() * 2 - 1, xa + 180, yy + r() * 3 - 1.5, xa + 160 + r() * 300, yy + r() * 2 - 1)
    c.stroke()
  }
  // the window, reflected dimly on the varnish
  g = c.createRadialGradient(x0 + 20, D + 40, 5, x0 + 20, D + 40, 220)
  g.addColorStop(0, 'rgba(140,165,200,0.12)')
  g.addColorStop(1, 'rgba(140,165,200,0)')
  c.fillStyle = g
  c.fillRect(x0, D, w, y1 - D)
  // the far edge of the desk against the wall
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.fillRect(x0, D - 1, w, 1.5)
  c.fillStyle = 'rgba(150,120,95,0.25)'
  c.fillRect(x0, D + 0.5, w, 1)

  // the cradle's frame, in cradle units
  c.save()
  const { dpr } = L
  c.setTransform(dpr * L.ck, 0, 0, dpr * L.ck, dpr * L.cox, dpr * L.coy)
  drawFrame(c)
  c.restore()
  drawPad(c)
  drawCup(c)
  drawKeyboard(c, L)
}

function drawSlogan(c: CanvasRenderingContext2D, L: Layout, lines: string[], cjk: boolean) {
  const { cx, y, w } = L.slogan
  const h = w * 0.3
  // drawn small and scaled up: a little out of focus, the room's depth of field
  const s = 0.62 * L.k * L.dpr
  const off = document.createElement('canvas')
  off.width = Math.ceil((w + 16) * s)
  off.height = Math.ceil((h + 16) * s)
  const o = off.getContext('2d')!
  o.scale(s, s)
  o.translate(8, 8)
  // frame: thin black aluminium; the print is a cream sheet, red characters
  o.fillStyle = 'rgba(0,0,0,0.35)'
  o.fillRect(2, 3, w, h)
  o.fillStyle = '#121416'
  o.fillRect(0, 0, w, h)
  o.fillStyle = '#4A4F54'
  o.fillRect(0, 0, w, 1)
  const m = 6
  let g = o.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#A9A69C')
  g.addColorStop(1, '#8C897F')
  o.fillStyle = g
  o.fillRect(m, m, w - 2 * m, h - 2 * m)
  o.fillStyle = '#8E2A22'
  o.textAlign = 'center'
  o.textBaseline = 'middle'
  const font = cjk ? '"Kaiti SC","STKaiti","KaiTi","PingFang SC","Noto Serif SC",serif' : 'Georgia,"Times New Roman",serif'
  const n = lines.length
  let px = cjk ? (h - 2 * m) / (n + 0.9) : (h - 2 * m) / (n + 1.1)
  o.font = `700 ${px}px ${font}`
  const widest = Math.max(...lines.map((l) => o.measureText(l).width))
  if (widest > w - 4 * m) px *= (w - 4 * m) / widest
  o.font = `700 ${px}px ${font}`
  lines.forEach((l, i) => o.fillText(l, w / 2, h / 2 + (i - (n - 1) / 2) * px * 1.22))
  // the glass: a faint diagonal sheen and the window's reflection
  g = o.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, 'rgba(170,195,225,0.16)')
  g.addColorStop(0.35, 'rgba(170,195,225,0.02)')
  g.addColorStop(1, 'rgba(0,0,0,0.12)')
  o.fillStyle = g
  o.fillRect(m, m, w - 2 * m, h - 2 * m)
  c.save()
  c.imageSmoothingQuality = 'high'
  // dimmed: the room is dark
  c.globalAlpha = 0.82
  c.drawImage(off, cx - w / 2 - 8, y - 8, w + 16, h + 16)
  c.restore()
}

/** the far edge of the slab's top face (cradle units); the ball shadows sit between it and BASE_Y */
export const SLAB_TOP = BASE_Y - 6

function drawFrame(c: CanvasRenderingContext2D) {
  // the base slab: black walnut, matt, one soft highlight along its top edge
  const bx0 = RAIL.x0 - 22
  const bx1 = RAIL.x1 + 22
  c.fillStyle = 'rgba(0,0,0,0.5)'
  c.beginPath()
  c.ellipse(195, DESK_Y + 3, (bx1 - bx0) / 2 + 14, 6, 0, 0, Math.PI * 2)
  c.fill()
  let g = c.createLinearGradient(0, BASE_Y, 0, DESK_Y)
  g.addColorStop(0, '#3A2C23')
  g.addColorStop(0.12, '#2A2019')
  g.addColorStop(1, '#18110D')
  c.fillStyle = g
  roundRect(c, bx0, BASE_Y, bx1 - bx0, DESK_Y - BASE_Y, 2.5)
  c.fill()
  // the slab's top face, seen just above edge-on: lit walnut, a little lighter toward the window. The balls'
  // shadows fall on it (drawn per frame).
  g = c.createLinearGradient(bx0, 0, bx1, 0)
  g.addColorStop(0, '#6A5140')
  g.addColorStop(0.5, '#5A4435')
  g.addColorStop(1, '#46352A')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(bx0 + 3, SLAB_TOP)
  c.lineTo(bx1 - 3, SLAB_TOP)
  c.lineTo(bx1, BASE_Y)
  c.lineTo(bx0, BASE_Y)
  c.closePath()
  c.fill()
  g = c.createLinearGradient(bx0, 0, bx1, 0)
  g.addColorStop(0, 'rgba(160,130,105,0.15)')
  g.addColorStop(0.35, 'rgba(190,160,130,0.42)')
  g.addColorStop(0.7, 'rgba(160,130,105,0.22)')
  g.addColorStop(1, 'rgba(160,130,105,0.08)')
  c.fillStyle = g
  c.fillRect(bx0 + 2, BASE_Y + 0.5, bx1 - bx0 - 4, 1.4)
  // grain on the slab's face
  const r = rng(5)
  c.lineWidth = 0.5
  for (let i = 0; i < 9; i++) {
    const yy = BASE_Y + 4 + r() * 18
    c.strokeStyle = 'rgba(70,50,38,0.35)'
    c.beginPath()
    c.moveTo(bx0 + r() * 60, yy)
    c.quadraticCurveTo(195, yy + r() * 2 - 1, bx1 - r() * 60, yy + r() * 2 - 1)
    c.stroke()
  }
  // the two posts: chrome rods from the rail down into the slab, a foot at each
  for (const px of [RAIL.x0, RAIL.x1]) {
    g = c.createLinearGradient(px - 2.5, 0, px + 2.5, 0)
    rodStops(g)
    c.fillStyle = g
    c.fillRect(px - 2.5, RAIL.y, 5, SLAB_TOP + 3 - RAIL.y)
    // the window glints down the post's left edge
    c.fillStyle = 'rgba(150,180,220,0.35)'
    c.fillRect(px - 2.2, RAIL.y + 30, 0.6, 120)
    // foot: a short chrome collar
    g = c.createLinearGradient(px - 5, 0, px + 5, 0)
    rodStops(g)
    c.fillStyle = g
    roundRect(c, px - 5, SLAB_TOP - 1, 10, 4.5, 1)
    c.fill()
  }
  // the rail (two rods seen as one): light, dark, light from top to bottom, with round ends
  g = c.createLinearGradient(0, RAIL.y - 2.5, 0, RAIL.y + 2.5)
  rodStops(g)
  c.fillStyle = g
  roundRect(c, RAIL.x0 - 4, RAIL.y - 2.5, RAIL.x1 - RAIL.x0 + 8, 5, 2.5)
  c.fill()
  // the panels' highlight along the top of the rail
  c.fillStyle = 'rgba(255,255,255,0.8)'
  c.fillRect(RAIL.x0 + 30, RAIL.y - 1.9, 60, 0.7)
  c.fillRect(RAIL.x0 + 130, RAIL.y - 1.9, 70, 0.7)
}

/** the sticky-note pad at the bottom left, and a marker lying beside it */
function drawPad(c: CanvasRenderingContext2D) {
  const { x, y } = PAD
  c.save()
  c.translate(x, y)
  c.rotate(-0.06)
  // shadow on the desk
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.beginPath()
  c.ellipse(2, 13, 34, 7, 0, 0, Math.PI * 2)
  c.fill()
  // the pad, seen nearly edge-on: a top face (foreshortened) and the stack's front edge
  c.fillStyle = '#C9B24A'
  c.fillRect(-30, 2, 60, 9)
  // page lines on the stack's edge
  c.strokeStyle = 'rgba(120,100,30,0.5)'
  c.lineWidth = 0.5
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.moveTo(-30, 3.5 + i * 1.4)
    c.lineTo(30, 3.5 + i * 1.4)
    c.stroke()
  }
  const g = c.createLinearGradient(0, -16, 0, 2)
  g.addColorStop(0, '#CDB850')
  g.addColorStop(1, '#E7D162')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(-26, -16)
  c.lineTo(28, -16)
  c.lineTo(30, 2)
  c.lineTo(-30, 2)
  c.closePath()
  c.fill()
  // last note's scribble, upside down to us: faint marker strokes
  c.strokeStyle = 'rgba(34,38,43,0.35)'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(-12, -8)
  c.quadraticCurveTo(-4, -11, 4, -7)
  c.moveTo(6, -9)
  c.lineTo(14, -6)
  c.stroke()
  c.restore()
  // the marker: black barrel, grey cap, lying at an angle
  c.save()
  c.translate(x + 40, y + 6)
  c.rotate(-0.32)
  c.fillStyle = 'rgba(0,0,0,0.4)'
  c.fillRect(-2, 5, 46, 4)
  let m = c.createLinearGradient(0, -3, 0, 4)
  m.addColorStop(0, '#4A4F55')
  m.addColorStop(0.35, '#1A1D20')
  m.addColorStop(1, '#0A0B0C')
  c.fillStyle = m
  roundRect(c, 0, -3, 30, 7, 3)
  c.fill()
  m = c.createLinearGradient(0, -3, 0, 4)
  m.addColorStop(0, '#9EA4AA')
  m.addColorStop(0.4, '#5E646A')
  m.addColorStop(1, '#2A2E32')
  c.fillStyle = m
  roundRect(c, 29, -3.5, 14, 8, 3)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,0.55)'
  c.fillRect(3, -2, 24, 0.8)
  c.restore()
}

/** the steel thermos, open, with goji berries floating in the tea (the steam is drawn per frame) */
export const CUP_TOP = CUP.y - 78
function drawCup(c: CanvasRenderingContext2D) {
  const { x, y } = CUP
  const hw = 21
  const top = CUP_TOP
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.5)'
  c.beginPath()
  c.ellipse(x + 3, y + 1, hw + 8, 5, 0, 0, Math.PI * 2)
  c.fill()
  // body: brushed steel, banded like the balls but soft
  let g = c.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#3C444B')
  g.addColorStop(0.12, '#8F9BA6')
  g.addColorStop(0.24, '#D2DAE0')
  g.addColorStop(0.34, '#8E98A1')
  g.addColorStop(0.55, '#4D555C')
  g.addColorStop(0.8, '#2B3136')
  g.addColorStop(1, '#171B1E')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(x - hw, top + 4)
  c.lineTo(x - hw + 1, y - 2)
  c.quadraticCurveTo(x, y + 4, x + hw - 1, y - 2)
  c.lineTo(x + hw, top + 4)
  c.closePath()
  c.fill()
  // a dark rubber band round the middle
  c.fillStyle = 'rgba(20,22,25,0.9)'
  c.fillRect(x - hw + 0.5, top + 40, 2 * hw - 1, 7)
  c.fillStyle = 'rgba(255,255,255,0.12)'
  c.fillRect(x - hw + 0.5, top + 40, 2 * hw - 1, 0.8)
  // the rim
  g = c.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#6B747C')
  g.addColorStop(0.3, '#F1F4F6')
  g.addColorStop(0.6, '#7E8891')
  g.addColorStop(1, '#30363B')
  c.strokeStyle = g
  c.lineWidth = 2
  c.beginPath()
  c.ellipse(x, top + 4, hw - 0.5, 4.2, 0, 0, Math.PI * 2)
  c.stroke()
  // the tea, seen at a low angle: a thin amber ellipse, and the goji berries on it
  c.fillStyle = '#5A3A14'
  c.beginPath()
  c.ellipse(x, top + 4.6, hw - 2.5, 2.8, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = 'rgba(220,170,90,0.35)'
  c.beginPath()
  c.ellipse(x - 5, top + 3.8, 8, 1, 0, 0, Math.PI * 2)
  c.fill()
  for (const [dx, dy, a] of [
    [-9, 0.4, 0.3],
    [-2, 1.2, -0.4],
    [6, 0.2, 0.2],
    [11, 1, 0.6],
  ]) {
    c.save()
    c.translate(x + dx, top + 4.4 + dy)
    c.rotate(a)
    c.fillStyle = '#C8321E'
    c.beginPath()
    c.ellipse(0, 0, 2.6, 1.4, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = 'rgba(255,190,160,0.6)'
    c.fillRect(-1.2, -0.9, 1.4, 0.5)
    c.restore()
  }
  // the lid, unscrewed, lying beside the cup
  g = c.createLinearGradient(0, y - 18, 0, y)
  g.addColorStop(0, '#9AA4AC')
  g.addColorStop(0.4, '#4B535A')
  g.addColorStop(1, '#1E2226')
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.beginPath()
  c.ellipse(x - 36, y + 2, 15, 3.5, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = g
  roundRect(c, x - 49, y - 17, 26, 18, 3)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,0.35)'
  c.fillRect(x - 46, y - 15, 1, 13)
}

function drawKeyboard(c: CanvasRenderingContext2D, L: Layout) {
  const top = 806
  if (L.y1 < top) return
  const x0 = L.wide ? 195 - 250 : L.x0 - 10
  const x1 = L.wide ? 195 + 250 : L.x1 + 10
  c.fillStyle = 'rgba(0,0,0,0.5)'
  c.fillRect(x0 - 4, top - 4, x1 - x0 + 8, 6)
  let g = c.createLinearGradient(0, top, 0, top + 40)
  g.addColorStop(0, '#2A2D31')
  g.addColorStop(0.15, '#1A1C1F')
  g.addColorStop(1, '#0C0D0E')
  c.fillStyle = g
  roundRect(c, x0, top, x1 - x0, L.y1 - top + 10, 5)
  c.fill()
  // the back row of keys, seen from the front
  c.fillStyle = '#25282C'
  for (let kx = x0 + 10; kx < x1 - 24; kx += 26) {
    roundRect(c, kx, top + 6, 22, 9, 2)
    c.fill()
  }
  c.fillStyle = 'rgba(255,255,255,0.08)'
  for (let kx = x0 + 10; kx < x1 - 24; kx += 26) c.fillRect(kx + 2, top + 6.5, 18, 0.7)
  g = c.createLinearGradient(0, top, 0, top + 2)
  g.addColorStop(0, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(x0 + 3, top, x1 - x0 - 6, 2)
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
