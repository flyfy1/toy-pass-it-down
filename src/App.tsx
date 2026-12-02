// Pass It Down / 层层传导 (clack.integ.life): a Newton's cradle on an office desk with the org chart on sticky notes.
// Pull the boss out and let go: the three in the middle do not move, and only the last one flies.
import { useEffect, useRef, useState } from 'react'
import { MoreMenu, pillClass } from './components/MoreMenu'
import { Hint } from './components/Hint'
import { applyMeta, locale, t, tx } from './i18n'
import { parseWords } from './share'
import { startGame } from './game'
import { clipLabel } from './notes'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
/** shots that show the interface */
const UI = !SHOT || SHOT === 'rest' || SHOT === 'names' || SHOT === 'ai'

const num = (k: string) => {
  try {
    return Number(localStorage.getItem(k)) || 0
  } catch {
    return 0
  }
}

/** up to five names; missing ones keep their defaults */
const ownWords = (raw: string | null) => parseWords(raw, 12).map(clipLabel).filter(Boolean).slice(0, 5)

export default function App() {
  const host = useRef<HTMLDivElement>(null)
  const [initial] = useState(() => ownWords(Q.get('w')))
  const [text, setText] = useState(() => initial.join(', '))
  const [touched, setTouched] = useState(false)
  const defaults = useRef(tx('clack_labels').split('|'))
  const next = useRef(tx('clack_next').split('|'))
  const stage = Q.has('stage') ? Math.max(0, Math.min(4, Number(Q.get('stage')) || 0)) : SHOT === 'ai' ? 4 : SHOT ? 0 : Math.min(4, num('clack.stage'))
  const labelsFor = (own: string[]) => {
    const l = defaults.current.map((d, i) => own[i] || d)
    if (stage > 0) l[4] = next.current[stage - 1]
    return l
  }
  const [labels] = useState(() => labelsFor(initial))
  const [hits] = useState(() => (SHOT ? 0 : num('clack.hits')))
  const [clacks] = useState(0)
  const [card, setCard] = useState('')

  useEffect(() => {
    applyMeta('clack')
    const g = startGame(
      host.current!,
      {
        onReady: () => {
          if (SHOT === 'card') {
            // the share card for out1 (the card builder is lazy, as in play)
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('clack', { snap: g.snapshot(), data: { h: 27, c: 29, s: 0, k: 1 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          document.body.dataset.ready = '1'
        },
        onFirst: () => setTouched(true),
      },
      labels,
      tx('clack_slogan').split('|'),
      locale === 'zh-CN' || locale === 'ja',
    )
    return () => g.dispose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="fixed left-1/2 top-3 z-20 w-80 max-w-[86vw] -translate-x-1/2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-center text-base text-white placeholder-white/50 placeholder:text-sm outline-none backdrop-blur-md focus:border-white/40 focus:bg-white/20"
          />
          <div className="pointer-events-none fixed inset-x-0 top-[54px] z-10 flex justify-center select-none">
            <span className={`${pillClass('clack')} min-h-[34px] tabular-nums`}>{t('clack_count', { c: clacks, h: hits, e: labels[4] })}</span>
          </div>
        </>
      )}
      {(!SHOT || Q.has('hint')) && <Hint text={t('hint_clack')} hidden={touched} toy="clack" />}
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#1B2127] object-contain" />}
      {UI && <MoreMenu current="clack" />}
    </>
  )
}
