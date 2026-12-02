// Screen layout. Design units are CSS px at 390 x 844 (spec section 3). On a phone the design column is scaled to fit
// and sits on the screen's bottom (the wall carries on above it). On a wide screen the cradle is drawn at 1.5x,
// centred, with the wall and the desk filling the width (spec section 4, desktop).
import { L as LEN, R, XS } from './model'

export const DW = 390
export const DH = 844
export const DESK_Y = 664
export const BASE_Y = 640
export const RAIL = { x0: 55, x1: 335, y: 370 }
export const PAD = { x: 70, y: 730 }
/** the thermos stands on the desk in front of the frame's right post, its foot at y (spec: about 330, 700) */
export const CUP = { x: 348, y: 726 }
/** the redrawn band (design y) */
export const BAND = { y0: 330, y1: 712 }

export interface Layout {
  W: number
  H: number
  k: number
  ox: number
  oy: number
  dpr: number
  wide: boolean
  /** the visible design-space rectangle */
  x0: number
  x1: number
  y0: number
  y1: number
  /** the pull limit, radians */
  maxPull: number
  /** the framed slogan: centre x, top y, width (design units) */
  slogan: { cx: number; y: number; w: number }
}

export function layout(W: number, H: number, dpr: number): Layout {
  const wide = W >= 700 && W > H
  let k: number
  let ox: number
  let oy: number
  if (wide) {
    k = Math.min(1.5, H / 560)
    ox = W / 2 - 195 * k
    oy = H * 0.76 - DESK_Y * k
  } else {
    k = Math.min(W / DW, H / DH)
    ox = (W - DW * k) / 2
    oy = H - DH * k
  }
  const x0 = -ox / k
  const x1 = (W - ox) / k
  const y0 = -oy / k
  const y1 = (H - oy) / k
  // the end ball's centre stays at least R inside the screen
  const room = Math.min(XS[0] - R - x0, x1 - R - XS[4])
  const cap = (wide ? 35 : 28) * (Math.PI / 180)
  const maxPull = Math.min(cap, Math.asin(Math.max(0.1, Math.min(1, room / LEN))))
  const slogan = wide ? { cx: (x0 + RAIL.x0) / 2 - 10, y: 400, w: Math.min(300, (RAIL.x0 - x0) * 0.78) } : { cx: 195, y: Math.max(120, y0 + 112), w: 300 }
  return { W, H, k, ox, oy, dpr, wide, x0, x1, y0, y1, maxPull, slogan }
}

/** design -> CSS px */
export const sx = (L: Layout, x: number) => L.ox + x * L.k
export const sy = (L: Layout, y: number) => L.oy + y * L.k
