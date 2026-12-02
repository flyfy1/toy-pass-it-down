// Pass It Down / 层层传导 (clack.integ.life): a Newton's cradle on an office desk with the org chart on sticky notes.
// Pull the boss out and let go: the three in the middle do not move, and only the last one flies. Every 100 hits on
// the last ball its note falls off and a new one goes on: 我 → 新来的 → 实习生 → 外包 → AI (the AI never falls).
import { useEffect, useRef, useState } from 'react'
import { MoreMenu, pillClass } from './components/MoreMenu'
import { Hint } from './components/Hint'
import { Tag } from './components/Tag'
import { applyMeta, locale, t, tx, type Key } from './i18n'
import { act, startAnalytics, track } from './analytics'
import { landing, live, offer, peakEvery, setSearch, sharePeak, stats, trackLanding, encodeWords } from './share'
import { type GameApi, startGame } from './game'
import { clipLabel } from './notes'
import { sound } from './sound'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const OG = SHOT === 'og'
/** shots that show the interface */
const UI = !SHOT || SHOT === 'rest' || SHOT === 'names' || SHOT === 'ai' || SHOT === 'ui'
const PER_STAGE = 100
const MAX_STAGE = 4

const num = (k: string) => {
  try {
    return Number(localStorage.getItem(k)) || 0
  } catch {
    return 0
  }
}
const save = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v))
  } catch {
    /* storage blocked: the counts live for this visit only */
  }
}

/** Up to five names by position (an empty one keeps its default): "老王,,小李" puts 老王 on the first note and 小李
 *  on the third. parseWords would drop the empties, so the position is kept here. */
const ownNames = (raw: string | null) =>
  (raw || '')
    .split(/[,，、;；\n]/)
    .slice(0, 5)
    .map((w) => clipLabel(w.replace(/[\u0000-\u001f\u007f<>]/g, '')))
/** for the link and stats.words: trailing empties dropped */
const trimNames = (n: string[]) => {
  const out = n.slice(0, 5)
  while (out.length && !out[out.length - 1]) out.pop()
  return out
}

/** The sender's hits (?h=, 1 to 4 digits), when this visit is a recipient's. Read here so the main bundle need not
 *  load cards.ts (the same rule as clackRival there). */
function rivalOf(): number | null {
  if (!landing.recipient) return null
  const m = /^\d{1,4}$/.exec(Q.get('h') || '')
  return m ? Number(m[0]) : null
}

type Line = { text: string; id: number; ms: number }

export default function App() {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<GameApi | null>(null)
  const gaTimer = useRef<number | undefined>(undefined)
  const urlTimer = useRef<number | undefined>(undefined)
  const defaults = useRef(tx('clack_labels').split('|'))
  const next = useRef(tx('clack_next').split('|'))
  const [initial] = useState(() => ownNames(Q.get('w')))
  const [rival] = useState(rivalOf)
  const [text, setText] = useState(() => trimNames(initial).join(', '))
  const [touched, setTouched] = useState(false)
  const [card, setCard] = useState('')
  const [line, setLine] = useState<Line | null>(null)
  const st = useRef({
    stage: Q.has('stage') ? Math.max(0, Math.min(MAX_STAGE, Number(Q.get('stage')) || 0)) : SHOT === 'ai' ? 4 : SHOT ? 0 : Math.min(MAX_STAGE, num('clack.stage')),
    hits: SHOT ? 0 : num('clack.hits'),
    clacks: SHOT ? 0 : num('clack.clacks'),
    own: initial,
  })
  const labelsNow = () => {
    const s = st.current
    const l = defaults.current.map((d, i) => s.own[i] || d)
    if (s.stage > 0) l[4] = next.current[s.stage - 1]
    return l
  }
  const [counts, setCounts] = useState(() => ({ c: st.current.clacks, h: st.current.hits, e: labelsNow()[4] }))
  const refresh = () => setCounts({ c: st.current.clacks, h: st.current.hits, e: labelsNow()[4] })

  useEffect(() => {
    applyMeta('clack')
    if (!SHOT) {
      startAnalytics('clack')
      trackLanding({ words: trimNames(initial).filter(Boolean).length })
    }
    stats.words = trimNames(initial)
    const s = st.current
    // the lines: one at a time under the counter
    const queue: Line[] = []
    let busyUntil = 0
    let timer = 0
    const show = (text: string, ms = 3200) => {
      queue.push({ text, id: performance.now() + Math.random(), ms })
      pump()
    }
    const pump = () => {
      const now = performance.now()
      if (now < busyUntil || !queue.length) return
      const l = queue.shift()!
      busyUntil = now + l.ms
      setLine(l)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        setLine(null)
        busyUntil = 0
        pump()
      }, l.ms)
    }
    const once = new Set<string>()
    const vars = (extra: Record<string, string> = {}) => {
      const l = labelsNow()
      return { a: l[0], b: l[1], c: l[2], d: l[3], e: l[4], ...extra }
    }
    const oneLine = (key: Key, extra: Record<string, string> = {}) => {
      if (once.has(key)) return
      once.add(key)
      show(t(key, vars(extra)))
    }

    let releases = 0
    let visitClacks = 0
    let visitHits = 0
    let unisons = 0
    let maxK = 0
    let peaks = 0
    let firstPeak = false
    let turning = false
    let sentAt = ''
    const data = () => ({ h: s.hits, c: s.clacks, s: s.stage, k: Math.max(1, maxK) })

    const turnover = () => {
      const g = api.current!
      if (s.stage >= MAX_STAGE) {
        oneLine('clack_g10')
        if (!SHOT) track('turnover', { stage: s.stage, hits: s.hits })
        return
      }
      turning = true
      const quitting = labelsNow()[4]
      const wasStage = s.stage
      g.dropNote()
      sound.peel()
      show(t('clack_g8', vars({ e: quitting })), 2600)
      act('quit')
      // the first note to fall (我, stage 0) can lead to stamp: the resignation letter needs a stamp
      if (wasStage === 0) offer('clack', 'quit', () => g.noteAt(), 2600)
      // the card: the note in mid-fall, received by the one who just quit. When 我 falls the card is quiet (no
      // slip): the quit bubble to stamp has the floor, and a slip would close it.
      window.setTimeout(() => sharePeak('clack', { snap: g.snapshot(), data: { ...data(), s: wasStage } }, wasStage === 0), 450)
      window.setTimeout(() => {
        s.stage = wasStage + 1
        save('clack.stage', s.stage)
        const label = labelsNow()[4]
        g.pressNote(label)
        sound.press()
        show(t('clack_g9', { x: label }), 2600)
        refresh()
        turning = false
        if (!SHOT) track('turnover', { stage: s.stage, hits: s.hits })
      }, wasStage === 0 ? 4000 : 2000)
    }

    const g = startGame(
      host.current!,
      {
        onReady: () => {
          if (SHOT === 'card') {
            stats.words = trimNames(s.own)
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('clack', { snap: g.snapshot(), data: { h: 27, c: 29, s: 0, k: 1 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          document.body.dataset.ready = '1'
        },
        onFirst() {
          setTouched(true)
          if (!SHOT && releases === 0) track('play_start')
        },
        onRelease(k, side, deg) {
          releases++
          maxK = Math.max(maxK, k)
          save('clack.n', num('clack.n') + 1)
          act('draw')
          if (!SHOT) track('release', { k, side, deg: Math.min(35, deg), n: releases })
          if (side === 'l') oneLine((['clack_g1', 'clack_g2', 'clack_g3', 'clack_g4'] as const)[k - 1])
          else if (k === 1) oneLine('clack_g5')
        },
        onClack({ w, landed }) {
          sound.clack(w)
          visitClacks++
          s.clacks++
          if (landed) {
            visitHits++
            s.hits++
            if (s.hits % 10 === 0) act('clack')
            if (s.hits % PER_STAGE === 0 && !turning) turnover()
          }
          if (visitClacks % 5 === 0 || landed) {
            save('clack.clacks', s.clacks)
            save('clack.hits', s.hits)
          }
          refresh()
        },
        onSwingOut(deg) {
          // the share picture: the far ball at the top of its first swing out
          if (deg < 15) return
          peaks++
          if (!firstPeak) {
            firstPeak = true
            sharePeak('clack', { snap: g.snapshot(), data: data() })
          } else peakEvery('clack', peaks, { snap: g.snapshot(), data: data() })
        },
        onUnison() {
          unisons++
          oneLine('clack_g7')
          if (!SHOT) track('unison', { n: unisons })
          if (unisons === 1) sharePeak('clack', { snap: g.snapshot(), data: data() }, true)
        },
        onTapBall(i) {
          sound.clack(0, 0.04)
          if (i >= 1 && i <= 3) oneLine('clack_g6', { x: labelsNow()[i] })
        },
        onTapPad() {
          // a fresh 我: the stage goes back to 0
          sound.tear()
          if (turning || s.stage === 0) return
          s.stage = 0
          save('clack.stage', 0)
          const label = labelsNow()[4]
          g.pressNote(label)
          window.setTimeout(() => sound.press(), 120)
          refresh()
        },
        onTapCup() {
          sound.cup()
        },
      },
      labelsNow(),
      tx('clack_slogan').split('|'),
      locale === 'zh-CN' || locale === 'ja',
    )
    api.current = g
    live.data = data
    live.snap = () => g.snapshot()

    // session_clack: on leaving, once per new count
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || SHOT) return
      save('clack.clacks', s.clacks)
      save('clack.hits', s.hits)
      const key = `${visitClacks}:${visitHits}`
      if (!visitClacks || key === sentAt) return
      sentAt = key
      track('session_clack', { clacks: visitClacks, hits: visitHits, stage: s.stage })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
      g.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onText = (value: string) => {
    setText(value)
    const own = ownNames(value)
    st.current.own = own
    const words = trimNames(own)
    stats.words = words
    api.current?.setLabels(labelsNow())
    refresh()
    window.clearTimeout(urlTimer.current)
    urlTimer.current = window.setTimeout(() => setSearch(words.length ? `?w=${encodeWords(words)}` : ''), 300)
    window.clearTimeout(gaTimer.current)
    const n = words.filter(Boolean).length
    if (n) gaTimer.current = window.setTimeout(() => track('labels_set', { count: n }), 2000)
  }

  const l0 = labelsNow()[0]
  return (
    <>
      <div ref={host} />
      {UI && (
        <>
          <input
            value={text}
            maxLength={80}
            placeholder={t('clack_input')}
            enterKeyHint="done"
            aria-label={t('clack_input')}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="fixed left-1/2 top-3 z-20 w-80 max-w-[86vw] -translate-x-1/2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-center text-base text-white placeholder-white/50 placeholder:text-sm outline-none backdrop-blur-md focus:border-white/40 focus:bg-white/20"
          />
          <div className="pointer-events-none fixed inset-x-0 top-[54px] z-10 flex justify-center select-none">
            <span className={`${pillClass('clack')} min-h-[34px] tabular-nums`}>{t('clack_count', counts)}</span>
          </div>
        </>
      )}
      {line && (
        <div key={line.id} style={{ animationDuration: `${line.ms}ms` }} className="clack-line pointer-events-none fixed inset-x-0 top-[100px] z-10 flex justify-center px-6 select-none">
          <span className="max-w-[340px] text-balance rounded-2xl bg-[#151A1F]/80 px-3.5 py-1.5 text-center text-[16px] font-medium leading-snug tracking-wide text-[#FFF3C4] shadow-[0_4px_14px_rgba(0,0,0,.35)] backdrop-blur-sm">
            {line.text}
          </span>
        </div>
      )}
      {!SHOT && rival !== null && <Tag text={t('clack_rival', { a: l0, h: rival })} className="top-[100px]" paper="bg-[#FFF9D6] text-[#22262B]" />}
      {(!SHOT || Q.has('hint')) && <Hint text={t('hint_clack')} hidden={touched} toy="clack" />}
      {OG && (
        <div className="pointer-events-none fixed inset-y-0 left-0 flex w-[40%] flex-col justify-center gap-3 pl-[5%] text-[#F2F4F6]">
          <div className="text-[68px] font-extrabold leading-none tracking-tight">{t('name_clack')}</div>
          <div className="max-w-[17ch] text-[26px] leading-snug text-[#F2F4F6]/80">{t('hint_clack')}</div>
          <div className="mt-2 font-mono text-[18px] text-[#FFE56B]">clack.integ.life</div>
        </div>
      )}
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#1B2127] object-contain" />}
      {UI && <MoreMenu current="clack" />}
    </>
  )
}
