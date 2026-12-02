// node --test test/. The baked ball's value range and horizon (spec section 4, "Value check").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bakeBall, lightness } from '../src/chrome.ts'

const s = bakeBall(88)
const c = s.size / 2
const L = (x: number, y: number) => {
  const i = (y * s.size + x) * 4
  return lightness(s.data[i], s.data[i + 1], s.data[i + 2])
}

test('the brightest area is at 95% lightness or more', () => {
  let max = 0
  for (let i = 0; i < s.data.length; i += 4) if (s.data[i + 3] > 250) max = Math.max(max, lightness(s.data[i], s.data[i + 1], s.data[i + 2]))
  assert.ok(max >= 95, `max ${max}`)
})

test('a crisp dark horizon about 0.1 R below the centre, and a near-black bottom', () => {
  const x = Math.floor(c)
  let row = -1
  let min = 999
  for (let y = Math.floor(c - 0.2 * s.r); y < c + 0.25 * s.r; y++)
    if (L(x, y) < min) [min, row] = [L(x, y), y]
  const at = (row + 0.5 - c) / s.r
  assert.ok(min <= 12, `horizon L ${min}`)
  assert.ok(at > 0.05 && at < 0.15, `horizon at ${at} R`)
  // the bottom (the ball's own shadow on the desk)
  let bottom = 999
  for (let y = Math.floor(c + 0.5 * s.r); y < c + 0.9 * s.r; y++) bottom = Math.min(bottom, L(x, y))
  assert.ok(bottom <= 12, `bottom L ${bottom}`)
})

test('the steel fallback keeps the range', () => {
  const t = bakeBall(88, 'steel')
  let max = 0
  for (let i = 0; i < t.data.length; i += 4) if (t.data[i + 3] > 250) max = Math.max(max, lightness(t.data[i], t.data[i + 1], t.data[i + 2]))
  assert.ok(max >= 95)
})
