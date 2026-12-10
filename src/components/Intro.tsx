import { useEffect, useState } from 'react'
import { chime } from '../lib/sound'
import { LOGO_COLORS } from './Logo'

/** ~2s opening: three people drift in, overlap, and a loop closes around them. Tap to skip. */
export function Intro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    chime()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = window.setTimeout(() => setLeaving(true), reduce ? 400 : 1950)
    const t2 = window.setTimeout(onDone, reduce ? 600 : 2400)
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
        <circle className="intro-burst" cx="0" cy="0" r="46" />
        <circle className="intro-burst b2" cx="0" cy="0" r="46" />
        <circle className="intro-ring" cx="0" cy="0" r="50" pathLength={1} />
        <g className="intro-people">
          <circle className="intro-p p1" cx="0" cy="-12.4" r="18" fill={LOGO_COLORS[0]} />
          <circle className="intro-p p2" cx="-11.1" cy="6.4" r="18" fill={LOGO_COLORS[1]} />
          <circle className="intro-p p3" cx="11.1" cy="6.4" r="18" fill={LOGO_COLORS[2]} />
        </g>
      </svg>
      <p className="intro-word">HUMAN&nbsp;API</p>
      <p className="intro-tag">Everyone gives. Everyone gets.</p>
    </div>
  )
}
