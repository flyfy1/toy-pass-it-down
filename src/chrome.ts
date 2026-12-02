// The chrome ball (spec section 4): one sprite baked at load by tracing a mirror sphere against a small analytic room,
// reused for all five balls. A far room reflects the same in a ball that moves a few centimetres, so this is the
// physics, not a shortcut. Pure: bakeBall() returns RGBA, so a test can check the value range and the horizon.
//
// Coordinates: the sprite is y-down; the room is y-up. The eye is at desk height, a little below the balls' centres,
// looking up by PITCH, so the reflected wall-desk edge sits about 0.1 R below the centre and bends like a smile.

export const PITCH = 0.22
/** 0: the pitch alone, an arch that wraps round the ball (kept: it read rounder than a bent smile at 0.2) */
export const BEND = 0
export type Material = 'chrome' | 'steel'

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const sstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

const CEIL = hex('#C3CBD2')
const PANEL = hex('#FFFFFF')
const GAP = hex('#AEB6BD')
const WALL_TOP = hex('#3A444D')
const WALL_BOT = hex('#20262C')
const EDGE = hex('#0A0C0E')
const WIN = hex('#6F8FC0')
const WIN_HI = hex('#A9C1E2')
const MULLION = hex('#1C232B')
const DESK_TOP = hex('#5A3D2B')
const DESK_BOT = hex('#1E140E')
const SHADOW = hex('#070504')
const GLOW = hex('#BFD8FF')
const SLAB_EDGE = hex('#B08C6C')
/** The room, seen along direction d (unit, y up). */
export function room(dx: number, dy: number, dz: number): RGB {
  // the window, on the left wall: it overrides the ceiling where they meet
  if (dx > -0.9 && dx < -0.5 && dy > 0.05 && dy < 0.5) {
    if (Math.abs(dx + 0.7) < 0.018 || Math.abs(dy - 0.3) < 0.014) return MULLION
    // brighter sky toward the top of the pane
    return mix(WIN, WIN_HI, sstep(0.1, 0.5, dy) * 0.8)
  }
  if (dy > 0.25) {
    // the ceiling: two long light panels, and the grid of tile joints
    if (Math.abs(dx) < 0.42 && ((dy > 0.45 && dy < 0.6) || (dy > 0.75 && dy < 0.9))) return PANEL
    const g = Math.abs(dx / 0.2 - Math.round(dx / 0.2))
    if (g < 0.05) return GAP
    // a little darker toward the wall
    return mix(mix(CEIL, WALL_TOP, 0.35), CEIL, sstep(0.25, 0.42, dy))
  }
  if (dy > 0.02) {
    // the far wall, and the monitor's glow behind the viewer (the small patch at the centre of the ball)
    let c = mix(WALL_BOT, WALL_TOP, (dy - 0.02) / 0.23)
    if (dz > 0.6) {
      const m = Math.exp(-(((dx - 0.13) / 0.075) ** 2) - (((dy - 0.12) / 0.06) ** 2))
      c = mix(c, GLOW, 0.75 * m)
    }
    // the crisp dark line where the wall meets the desk
    return dy < 0.045 ? mix(EDGE, c, sstep(0.03, 0.045, dy)) : c
  }
  // the desk: warm at the horizon, nearly black underneath (the ball's own shadow)
  if (dy > -0.012) return EDGE
  const u = Math.min(1, -dy)
  let c = mix(DESK_TOP, DESK_BOT, Math.pow(u, 0.75))
  // the walnut slab under the balls: its lit top edge as one thin warm line, and the slab darker below it
  if (u > 0.3 && u < 0.33) return mix(SLAB_EDGE, c, Math.abs(u - 0.315) / 0.015)
  if (u >= 0.33) c = mix(c, SHADOW, 0.35)
  return mix(c, SHADOW, 0.85 * sstep(0.55, 1, u))
}

export interface Sprite {
  /** side, device px (the disc's diameter plus a soft edge of `pad` px each side) */
  size: number
  pad: number
  /** the disc's radius, device px */
  r: number
  data: Uint8ClampedArray
}

/** Bake the ball: diameter `diam` device px, 4 x 4 samples a pixel. */
export function bakeBall(diam: number, mat: Material = 'chrome'): Sprite {
  const pad = 2
  const r = diam / 2
  const size = Math.ceil(diam) + 2 * pad
  const c0 = size / 2
  const data = new Uint8ClampedArray(size * size * 4)
  const S = 4
  const sp = Math.sin(PITCH)
  const cp = Math.cos(PITCH)
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      let R = 0
      let G = 0
      let B = 0
      let cover = 0
      for (let sy = 0; sy < S; sy++)
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S - c0) / r
          const yDown = (py + (sy + 0.5) / S - c0) / r
          const q = x * x + yDown * yDown
          if (q >= 1) continue
          const nx = x
          const ny = -yDown
          const nz = Math.sqrt(1 - q)
          // the view ray, looking up by PITCH: v = (0, sin p, -cos p)
          const vy = sp
          const vz = -cp
          const vn = vy * ny + vz * nz
          const dx = -2 * vn * nx
          // the sideways term bends the reflected horizon into a shallow smile (the pitch alone gives an arch)
          const dy = vy - 2 * vn * ny - BEND * nx * nx
          const dz = vz - 2 * vn * nz
          let col = room(dx, dy, dz)
          // the rim: everything compresses toward it; the outer 8% is darker
          const rr = Math.sqrt(q)
          const f = 1 - 0.25 * sstep(0.9, 0.96, rr)
          R += col[0] * f
          G += col[1] * f
          B += col[2] * f
          cover++
        }
      const i = (py * size + px) * 4
      if (!cover) continue
      data[i] = R / cover
      data[i + 1] = G / cover
      data[i + 2] = B / cover
      data[i + 3] = (255 * cover) / (S * S)
    }
  if (mat === 'steel') brush(data, size, Math.max(3, Math.round((9 * diam) / 88)))
  highlight(data, size, c0, r)
  return { size, pad, r, data }
}

/** brushed steel: a box blur along x only, inside the disc (the bands and the highlight stay; the mirror detail goes) */
function brush(d: Uint8ClampedArray, size: number, w: number) {
  const h = w >> 1
  const row = new Float32Array(size * 3)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let k = -h; k <= h; k++) {
        const xx = x + k
        if (xx < 0 || xx >= size) continue
        const j = (y * size + xx) * 4
        if (d[j + 3] < 128) continue
        r += d[j]
        g += d[j + 1]
        b += d[j + 2]
        n++
      }
      if (n) {
        row[x * 3] = r / n
        row[x * 3 + 1] = g / n
        row[x * 3 + 2] = b / n
      }
    }
    for (let x = 0; x < size; x++) {
      const j = (y * size + x) * 4
      if (!d[j + 3]) continue
      d[j] = row[x * 3]
      d[j + 1] = row[x * 3 + 1]
      d[j + 2] = row[x * 3 + 2]
    }
  }
}

/** one small hard highlight, upper left: a white dot with a glow (the panel nearest the eye, seen point-on) */
function highlight(d: Uint8ClampedArray, size: number, c0: number, r: number) {
  const s = r / 22
  const hx = c0 - 0.35 * r
  const hy = c0 - 0.45 * r
  const core = 1.1 * s
  const glow = 3.2 * s
  for (let y = Math.floor(hy - glow - 2); y <= hy + glow + 2; y++)
    for (let x = Math.floor(hx - glow - 2); x <= hx + glow + 2; x++) {
      if (x < 0 || y < 0 || x >= size || y >= size) continue
      const i = (y * size + x) * 4
      if (!d[i + 3]) continue
      const dist = Math.hypot(x + 0.5 - hx, y + 0.5 - hy)
      const a = Math.max(1 - sstep(core * 0.6, core + 0.6, dist), 0.55 * Math.exp(-((dist / glow) ** 2) * 2.2))
      if (a <= 0) continue
      d[i] += (255 - d[i]) * a
      d[i + 1] += (255 - d[i + 1]) * a
      d[i + 2] += (255 - d[i + 2]) * a
    }
}

/** relative lightness (CIE L*, 0..100) of an sRGB colour */
export function lightness(r: number, g: number, b: number) {
  const lin = (v: number) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const Y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y
}
