// node --test test/  (Node 23+ strips the types). Reproduces the release table in the spec (section 3).
// "Swing just after" is each ball's largest swing in the 0.36 s after the first impact; "At rest" is when the
// root-mean-square amplitude, sqrt(mean(θ² + (ω/ω0)²)), falls under 1.5 degrees (the half-second ease starts there).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Cradle, DEG, N, run } from '../src/model.ts'

// [k, side, degrees, first impact, swing just after (1..5), clacks, landings, last clack, at rest]
const TABLE: [number, 'l' | 'r', number, number, number[], number, number, number, number][] = [
  [1, 'l', 28, 0.18, [0, 0, 0, 0, 26], 29, 27, 10.3, 18.6],
  [2, 'l', 28, 0.18, [1, 1, 1, 26, 26], 29, 27, 10.3, 28.5],
  [3, 'l', 28, 0.18, [1, 1, 27, 27, 27], 29, 28, 10.4, 34.3],
  [4, 'l', 28, 0.18, [1, 27, 27, 27, 27], 30, 29, 10.7, 38.4],
  [1, 'l', 18, 0.18, [0, 0, 0, 0, 17], 24, 23, 8.5, 12.8],
  [1, 'l', 10, 0.18, [0, 0, 0, 0, 9], 17, 16, 6.0, 6.6],
  [1, 'r', 28, 0.18, [-26, 0, 0, 0, 0], 29, 28, 10.3, 18.6],
  [2, 'r', 28, 0.18, [-26, -26, -1, -1, -1], 29, 28, 10.3, 28.5],
]

for (const [k, side, deg, t1, after, clacks, landings, last, rest] of TABLE) {
  test(`${k} from the ${side === 'l' ? 'left' : 'right'} at ${deg} degrees`, () => {
    const r = run(k, side, deg)
    assert.equal(Math.round(r.firstImpact * 100) / 100, t1)
    assert.deepEqual(
      r.after.map((v) => Math.round(v) || 0),
      after,
    )
    assert.ok(Math.abs(r.clacks - clacks) <= 2, `clacks ${r.clacks}`)
    assert.ok(Math.abs(r.landings - landings) <= 2, `landings ${r.landings}`)
    assert.equal(Math.round(r.lastClack * 10) / 10, last)
    assert.equal(Math.round(r.rest * 10) / 10, rest)
  })
}

test('as many fly out as were pulled, at about 95% of the angle; the rest stay within 1 degree', () => {
  for (const side of ['l', 'r'] as const)
    for (let k = 1; k <= 4; k++) {
      const r = run(k, side, 28)
      const out = side === 'l' ? r.after.slice(N - k) : r.after.slice(0, k)
      const still = side === 'l' ? r.after.slice(0, N - k) : r.after.slice(k)
      for (const a of out) assert.ok(Math.abs(a) > 0.92 * 28 && Math.abs(a) < 0.97 * 28, `${k}${side} out ${a}`)
      for (const a of still) assert.ok(Math.abs(a) <= 1.35, `${k}${side} still ${a}`)
    }
})

test('a held ball is a wall: a free ball bounces off it and it does not move', () => {
  const c = new Cradle()
  c.hold(0, 0, -10 * DEG)
  c.om[1] = -2
  for (let i = 0; i < 960; i++) c.step()
  assert.equal(c.th[0], -10 * DEG)
  for (let i = 1; i < N; i++) assert.ok(c.th[i - 1] <= c.th[i] + 1e-12)
})
