// Pass It Down's sound (spec section 6), synthesised with the shared AudioEngine. A real cradle's click is short and
// high: two sines and a click, no body, no ring. Swaying together makes no sound at all.
import { audio } from './engine/AudioEngine'
import { haptic } from './engine/juice'

const quiet = () => document.hidden

export const sound = {
  unlock() {
    audio.unlock()
  },
  /** a clack at closing speed w (rad/s); a strong one (over 2 rad/s) adds the frame */
  clack(w: number, gain?: number) {
    if (quiet()) return
    const g = gain ?? Math.min(0.2, 0.045 * w)
    audio.noise({ dur: 0.004, gain: g * 0.9, filter: 'highpass', freq: 2500, q: 0.7, attack: 0.0005 })
    audio.tone({ freq: 3100, type: 'sine', dur: 0.018, gain: g, attack: 0.0008 })
    audio.tone({ freq: 4700, type: 'sine', dur: 0.018, gain: g * 0.6, attack: 0.0008 })
    if (w > 2) audio.tone({ freq: 800, type: 'sine', dur: 0.12, gain: 0.03, attack: 0.002 })
    haptic(5)
  },
  /** the note peels and falls */
  peel() {
    if (quiet()) return
    audio.noise({ dur: 0.08, gain: 0.12, filter: 'bandpass', freq: 1500, q: 1.5, attack: 0.004 })
    haptic(20)
  },
  /** a new note pressed on */
  press() {
    if (quiet()) return
    audio.tone({ freq: 90, type: 'sine', dur: 0.06, gain: 0.22, attack: 0.003 })
    audio.noise({ dur: 0.03, gain: 0.08, filter: 'lowpass', freq: 500, q: 0.7, attack: 0.002 })
    haptic(12)
  },
  /** a page torn off the pad */
  tear() {
    if (quiet()) return
    audio.noise({ dur: 0.07, gain: 0.14, filter: 'bandpass', freq: 2000, q: 1.2, attack: 0.003 })
  },
  /** the thermos: a dull tap on steel */
  cup() {
    if (quiet()) return
    audio.tone({ freq: 1250, type: 'sine', dur: 0.09, gain: 0.04, attack: 0.002 })
    audio.noise({ dur: 0.02, gain: 0.05, filter: 'bandpass', freq: 2400, q: 2, attack: 0.001 })
  },
}
