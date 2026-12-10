import { useEffect, useState } from 'react'
import { chime } from '../lib/sound'

/** ~2s opening: three dots meet, the loop draws itself, the name lands. Tap to skip. */
export function Intro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    chime()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = window.setTimeout(() => setLeaving(true), reduce ? 400 : 1900)
    const t2 = window.setTimeout(onDone, reduce ? 600 : 2350)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [onDone])

  return (
    <div
      className={`intro${leaving ? ' is-leaving' : ''}`}
      onPointerDown={() => {
        setLeaving(true)
        window.setTimeout(onDone, 300)
      }}
      role="presentation"
    >
      <svg className="intro-mark" viewBox="-60 -60 120 120" aria-hidden>
        <circle className="intro-burst" cx="0" cy="0" r="40" />
        <circle className="intro-burst b2" cx="0" cy="0" r="40" />
        <polygon className="intro-fill" points="0,-40 34.6,20 -34.6,20" />
        <path className="intro-edge e1" d="M0 -40 L34.6 20" pathLength={1} />
        <path className="intro-edge e2" d="M34.6 20 L-34.6 20" pathLength={1} />
        <path className="intro-edge e3" d="M-34.6 20 L0 -40" pathLength={1} />
        <circle className="intro-dot d1" cx="0" cy="-40" r="7" />
        <circle className="intro-dot d2" cx="34.6" cy="20" r="7" />
        <circle className="intro-dot d3" cx="-34.6" cy="20" r="7" />
      </svg>
      <p className="intro-word">HUMAN&nbsp;API</p>
      <p className="intro-tag">Everyone gives. Everyone gets.</p>
    </div>
  )
}
