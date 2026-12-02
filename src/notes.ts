// The sticky notes (spec section 4): 40 x 24, folded round the strings 46 px above each ball's centre, yellow, the
// last one blue. A handwritten label in dark marker, one corner curling, a soft shadow. Each note is baked once per
// label and scale, then drawn rotated with its strings.
import { LABEL_FONT_LATIN, LABEL_FONT_ZH, isCJK } from './scene'

export const NOTE_W = 40
export const NOTE_H = 24
export const NOTE_UP = 46
const M = 6

/** at most 3 CJK or 6 Latin characters (longer ones are cut) */
export const clipLabel = (w: string) => {
  const s = w.trim()
  return isCJK(s) ? [...s].slice(0, 3).join('') : [...s].slice(0, 6).join('')
}

/** the type size for a label: 13 px for up to 2 CJK or 4 Latin, 11 for 3 CJK or 5 Latin, 9.5 for 6 Latin */
export function labelPx(s: string) {
  const n = [...s].length
  if (isCJK(s)) return n <= 2 ? 13 : 11
  return n <= 4 ? 13 : n === 5 ? 11 : 9.5
}

export function labelFont(s: string, px: number) {
  return isCJK(s) ? `700 ${px}px ${LABEL_FONT_ZH}` : `600 ${px * 1.3}px ${LABEL_FONT_LATIN}` // Caveat runs small: its x-height is about 0.77 of a sans
}

/** the label's font size after a last fit to the note (never wider than 35 px) */
export function fitPx(c: CanvasRenderingContext2D, s: string) {
  let px = labelPx(s)
  c.font = labelFont(s, px)
  const w = c.measureText(s).width
  if (w > NOTE_W - 5) px *= (NOTE_W - 5) / w
  return px
}

export interface NoteSprite {
  canvas: HTMLCanvasElement
  /** device px per design unit */
  s: number
}

/** Bake a note: `blue` for the last ball. The sprite's centre is the note's centre. */
export function bakeNote(text: string, blue: boolean, s: number, seed: number): NoteSprite {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((NOTE_W + 2 * M) * s)
  canvas.height = Math.ceil((NOTE_H + 2 * M) * s)
  const c = canvas.getContext('2d')!
  c.scale(s, s)
  c.translate(M, M)
  const w = NOTE_W
  const h = NOTE_H
  const curl = 7
  const base = blue ? '#9AD4F5' : '#FFE56B'
  const dark = blue ? '#6FA9CC' : '#D9BC3E'
  // the note's outline with the bottom-right corner lifted off
  const body = () => {
    c.beginPath()
    c.moveTo(0, 0.6)
    c.lineTo(w, 0)
    c.lineTo(w, h - curl)
    c.quadraticCurveTo(w - curl * 0.3, h - curl * 0.35, w - curl, h + 0.3)
    c.lineTo(0.4, h + 0.6)
    c.closePath()
  }
  // soft shadow
  c.save()
  c.shadowColor = 'rgba(0,0,0,0.45)'
  c.shadowBlur = 3 * s
  c.shadowOffsetX = 0.8 * s
  c.shadowOffsetY = 1.6 * s
  c.fillStyle = base
  body()
  c.fill()
  c.restore()
  // paper: lit from the upper left, the adhesive strip at the top a touch darker, a vertical crease where it folds
  let g = c.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, 'rgba(255,255,255,0.22)')
  g.addColorStop(0.55, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.12)')
  c.fillStyle = base
  body()
  c.fill()
  c.fillStyle = g
  c.fill()
  c.fillStyle = 'rgba(120,90,0,0.10)'
  if (blue) c.fillStyle = 'rgba(0,50,90,0.10)'
  c.fillRect(0, 0.6, w, 4)
  g = c.createLinearGradient(w / 2 - 2, 0, w / 2 + 2, 0)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(0.5, 'rgba(0,0,0,0.10)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(w / 2 - 2, 0.5, 4, h)
  // the curl: the underside of the lifted corner, with a little shadow beneath it
  c.save()
  c.shadowColor = 'rgba(0,0,0,0.35)'
  c.shadowBlur = 1.5 * s
  c.shadowOffsetX = -0.4 * s
  c.shadowOffsetY = -0.4 * s
  g = c.createLinearGradient(w - curl, h, w, h - curl)
  g.addColorStop(0, dark)
  g.addColorStop(1, base)
  c.fillStyle = g
  c.beginPath()
  c.moveTo(w, h - curl)
  c.quadraticCurveTo(w - curl * 0.75, h - curl * 0.75, w - curl, h + 0.3)
  c.quadraticCurveTo(w - curl * 0.3, h - curl * 0.35, w, h - curl)
  c.fill()
  c.restore()
  // the label, in marker: a slight tilt and a slightly uneven baseline
  const px = fitPx(c, text)
  c.font = labelFont(text, px)
  c.fillStyle = '#22262B'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const tilt = (((seed * 7919) % 13) / 13 - 0.5) * 0.08
  c.save()
  c.translate(w / 2 - 1, h / 2 + 1.5)
  c.rotate(tilt)
  c.fillText(text, 0, isCJK(text) ? 0.5 : 0)
  c.restore()
  return { canvas, s }
}
