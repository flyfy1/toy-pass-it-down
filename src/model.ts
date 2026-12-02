// The cradle (spec section 3): five balls on strings, one angle and one rate each. Free motion is a damped pendulum
// with a 0.72 s period; contact is an instant exchange between neighbours with restitution 0.975. 960 steps a second,
// in the order rate, angle, contact. No randomness anywhere: the same pull always gives the same run.

export const N = 5
export const R = 22
export const L = 180
export const RAIL_Y = 370
export const XS = [107, 151, 195, 239, 283] as const
export const BALL_Y = RAIL_Y + L
export const HZ = 960
export const DT = 1 / HZ
export const W0 = (2 * Math.PI) / 0.72
export const DRAG = 0.14
export const E = 0.975
export const CLACK_W = 0.35
export const STRONG_W = 2
export const DEG = Math.PI / 180
/** the pull limit on a 390 px phone */
export const MAX_PULL = 28 * DEG
/** under this swing (root mean square of the amplitudes) everything eases to rest */
export const REST_AMP = 1.5 * DEG
export const EASE_S = 0.5

export interface Clack {
  /** model time, s */
  t: number
  /** the fastest closing speed in the clack, rad/s */
  w: number
  /** the pair (3, 4), zero-based, was one of them */
  last: boolean
  /** which pairs closed (bit i: balls i and i+1) */
  pairs: number
}

export class Cradle {
  th = new Float64Array(N)
  om = new Float64Array(N)
  /** balls fixed where the finger put them */
  held = new Uint8Array(N)
  t = 0
  clacks = 0
  landings = 0
  lastClack = -1
  lastLanding = -9
  /** clacks of the current run, oldest first; the caller drains it */
  events: Clack[] = []
  /** easing to rest: the time it started, and the angles and rates then */
  easeAt = -1
  private easeTh = new Float64Array(N)
  private easeOm = new Float64Array(N)
  /** the energy amplitude of each ball, sqrt(θ² + (ω/ω0)²) */
  amp(i: number) {
    return Math.hypot(this.th[i], this.om[i] / W0)
  }
  rms() {
    let s = 0
    for (let i = 0; i < N; i++) s += this.th[i] ** 2 + (this.om[i] / W0) ** 2
    return Math.sqrt(s / N)
  }
  get still() {
    for (let i = 0; i < N; i++) if (this.th[i] !== 0 || this.om[i] !== 0) return false
    return true
  }
  /** hold balls [from, to] (inclusive) at angle a, rate zero */
  hold(from: number, to: number, a: number) {
    this.held.fill(0)
    for (let i = from; i <= to; i++) {
      this.held[i] = 1
      this.th[i] = a
      this.om[i] = 0
    }
    this.easeAt = -1
  }
  release() {
    this.held.fill(0)
  }
  step() {
    const { th, om, held } = this
    this.t += DT
    if (this.easeAt >= 0) {
      // the last half second: a smooth fade of what is left, so it stops instead of creeping
      const u = Math.min(1, (this.t - this.easeAt) / EASE_S)
      const f = 1 - u * u * (3 - 2 * u)
      for (let i = 0; i < N; i++) {
        if (held[i]) continue
        const w = W0 * (this.t - this.easeAt)
        th[i] = f * (this.easeTh[i] * Math.cos(w) + (this.easeOm[i] / W0) * Math.sin(w))
        om[i] = f * (this.easeOm[i] * Math.cos(w) - this.easeTh[i] * W0 * Math.sin(w))
      }
      if (u >= 1) {
        th.fill(0)
        om.fill(0)
        this.easeAt = -1
      }
      return
    }
    for (let i = 0; i < N; i++) {
      if (held[i]) continue
      om[i] += (-W0 * W0 * Math.sin(th[i]) - DRAG * om[i]) * DT
      th[i] += om[i] * DT
    }
    let wMax = 0
    let pairs = 0
    for (let pass = 0; pass < 8; pass++) {
      let closing = false
      for (let i = 0; i < N - 1; i++) {
        const j = i + 1
        if (th[i] <= th[j]) continue
        const hi = held[i]
        const hj = held[j]
        if (hi && hj) continue
        // overlapping: put them together (a held ball does not move)
        const m = hi ? th[i] : hj ? th[j] : (th[i] + th[j]) / 2
        th[i] = m
        th[j] = m
        if (om[i] <= om[j]) continue
        closing = true
        const a = om[i]
        const b = om[j]
        const w = a - b
        if (w > CLACK_W) {
          pairs |= 1 << i
          if (w > wMax) wMax = w
        }
        if (hi) om[j] = a + E * (a - b)
        else if (hj) om[i] = b - E * (a - b)
        else {
          om[i] = ((1 - E) * a + (1 + E) * b) / 2
          om[j] = ((1 + E) * a + (1 - E) * b) / 2
        }
      }
      if (!closing) break
    }
    if (pairs) {
      const last = (pairs & (1 << (N - 2))) !== 0
      if (this.t - this.lastClack >= 0.03) {
        this.clacks++
        this.events.push({ t: this.t, w: wMax, last, pairs })
      } else {
        const ev = this.events[this.events.length - 1]
        if (ev) {
          ev.w = Math.max(ev.w, wMax)
          ev.pairs |= pairs
          ev.last = ev.last || last
        }
      }
      this.lastClack = this.t
      if (last && this.t - this.lastLanding >= 0.2) {
        this.landings++
        this.lastLanding = this.t
      }
    }
    let anyHeld = false
    for (let i = 0; i < N; i++) if (held[i]) anyHeld = true
    if (!anyHeld && this.rms() < REST_AMP && !this.still) {
      this.easeAt = this.t
      this.easeTh.set(th)
      this.easeOm.set(om)
    }
  }
}

/** A pull: k balls from one side, at a angle (radians, positive). */
export function pulled(k: number, side: 'l' | 'r', a: number) {
  const c = new Cradle()
  if (side === 'l') c.hold(0, k - 1, -a)
  else c.hold(N - k, N - 1, a)
  c.release()
  return c
}

export interface Run {
  firstImpact: number
  /** each ball's largest swing (degrees, signed) in the half period after the first impact */
  after: number[]
  clacks: number
  landings: number
  lastClack: number
  /** when the swing fell under REST_AMP and the half-second ease to rest began */
  rest: number
}

/** Run a release to rest (the spec's table). */
export function run(k: number, side: 'l' | 'r', deg: number, limit = 120): Run {
  const c = pulled(k, side, deg * DEG)
  let first = -1
  const peak = new Float64Array(N)
  let lastClack = 0
  let rest = -1
  while (c.t < limit) {
    const before = c.clacks
    c.step()
    if (c.clacks > before) {
      lastClack = c.t
      if (first < 0) first = c.t
    }
    if (first >= 0 && c.t <= first + 0.36) for (let i = 0; i < N; i++) if (Math.abs(c.th[i]) > Math.abs(peak[i])) peak[i] = c.th[i]
    if (rest < 0 && c.easeAt >= 0) rest = c.easeAt
    if (c.still) break
  }
  return {
    firstImpact: first,
    after: [...peak].map((v) => v / DEG),
    clacks: c.clacks,
    landings: c.landings,
    lastClack,
    rest,
  }
}
