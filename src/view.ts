// Screen layout. Design units are CSS px at 390 x 844 (spec section 3). On a phone the design column is scaled to fit
// and sits on the screen's bottom (the wall carries on above it). On a wide screen the cradle is drawn at 1.5x,
// centred, with the wall and the desk filling the width (spec section 4, desktop).
//
// Two spaces. The room (wall, slogan, desk, pad, thermos, keyboard) is in design units. The cradle (frame, balls,
// strings, notes) is in "cradle units", the spec's numbers unchanged (rail y 370, balls at y 550, base 640..664),
// mapped onto the room with its own scale: at the phone gate (2026-12-02) the lead asked for a cradle about 1.25x
// bigger and higher, under the banner, so on a phone it is drawn at CRADLE_S with its base on a desk raised to
// PHONE_DESK. The model is unchanged; only the pull limit falls (the end ball must stay mostly on the screen).
import { L as LEN, R, XS } from './model'

export const DW = 390
export const DH = 844
/** the desk's far edge in cradle units (the slab's foot) */
export const DESK_Y = 664
export const BASE_Y = 640
export const RAIL = { x0: 55, x1: 335, y: 370 }
/** room objects, design units */
export const PAD = { x: 70, y: 738 }
/** the thermos stands on the desk in front of the frame's right end, its foot at y (spec: about 330, 700) */
export const CUP = { x: 346, y: 742 }
/** the redrawn band (cradle units) */
export const BAND = { y0: 330, y1: 712 }
const CRADLE_S = 1.2
const OG = new URLSearchParams(location.search).get('shot') === 'og'
const PHONE_DESK = 636

export interface Layout {
  W: number
  H: number
  /** the room: CSS px per design unit, and the design origin on the screen */
  k: number
  ox: number
  oy: number
  dpr: number
  wide: boolean
  /** the og card (no slogan: the title is on that side) */
  og: boolean
  /** the visible design-space rectangle */
  x0: number
  x1: number
  y0: number
  y1: number
  /** the desk's far edge, design units */
  desk: number
  /** the cradle: CSS px per cradle unit, and the cradle origin on the screen */
  ck: number
  cox: number
  coy: number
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
  let s: number
  let desk: number
  if (wide) {
    k = Math.min(1.5, H / 560)
    // the og card keeps its left side for the title
    ox = W * (OG ? 0.68 : 0.5) - 195 * k
    oy = H * 0.76 - DESK_Y * k
    s = 1
    desk = DESK_Y
  } else {
    k = Math.min(W / DW, H / DH)
    ox = (W - DW * k) / 2
    oy = H - DH * k
    s = CRADLE_S
    desk = PHONE_DESK
  }
  const ck = k * s
  const cox = ox + (195 - 195 * s) * k
  const coy = oy + (desk - DESK_Y * s) * k
  const x0 = -ox / k
  const x1 = (W - ox) / k
  const y0 = -oy / k
  const y1 = (H - oy) / k
  // the end ball's centre stays inside the screen by at least 0.3 R (in cradle units)
  const cx0 = -cox / ck
  const cx1 = (W - cox) / ck
  const room = Math.min(XS[0] - 0.3 * R - cx0, cx1 - 0.3 * R - XS[4])
  const cap = (wide ? 35 : 28) * (Math.PI / 180)
  const maxPull = Math.min(cap, Math.asin(Math.max(0.1, Math.min(1, room / LEN))))
  const railX0 = 195 + (RAIL.x0 - 195) * s
  const slogan = wide ? { cx: (x0 + railX0) / 2 - 10, y: 400, w: Math.min(300, (railX0 - x0) * 0.78) } : { cx: 195, y: Math.max(136, y0 + 128), w: 300 }
  return { W, H, k, ox, oy, dpr, wide, og: OG, x0, x1, y0, y1, desk, ck, cox, coy, maxPull, slogan }
}
