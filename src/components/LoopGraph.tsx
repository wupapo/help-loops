import { useMemo } from 'react'
import { committedIds, loopKey } from '../lib/loops'
import { SKILL_COLOR, type Commit, type Loop, type Person } from '../lib/types'

type Props = {
  people: Person[]
  loops: Loop[]
  commits: Commit[]
  meId?: string | null
  newKeys?: Set<string>
  focusKey?: string | null
  label?: string
  /** Small thumbnail: fat dots and lines, no labels. */
  compact?: boolean
  /** Crop tight around a single loop of three (loop card, sample). */
  tight?: boolean
  /** Tap a dot to open that person. */
  onPick?: (p: Person) => void
}

const S = 400
const C = S / 2

/** Short display name: the full name if it fits, otherwise the first word, otherwise cut. */
export function firstName(name: string, max = 12) {
  const full = name.trim().replace(/\s+/g, ' ')
  if (full.length <= max) return full
  const first = full.split(' ')[0]
  if (first.length >= 2 && first.length <= max) return first
  return `${full.slice(0, max - 1)}…`
}

export function LoopGraph({ people, loops, commits, meId, newKeys, focusKey, label, compact, tight, onPick }: Props) {
  const n = people.length
  const R = n <= 3 ? 110 : 138
  const dotR = compact ? 22 : n > 40 ? 5 : n > 24 ? 8 : n > 12 ? 12 : 16
  const initials = !compact && dotR >= 12

  const pos = useMemo(() => {
    const m = new Map<string, { x: number; y: number; ang: number }>()
    people.forEach((p, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(n, 1)
      m.set(p.id, { x: C + R * Math.cos(ang), y: C + R * Math.sin(ang), ang })
    })
    return m
  }, [people, n, R])

  const loopMembers = useMemo(() => {
    const s = new Set<string>()
    loops.forEach((l) => [l.a, l.b, l.c].forEach((id) => s.add(id)))
    return s
  }, [loops])

  const committed = useMemo(() => new Set(commits.map((c) => c.person_id)), [commits])

  // Faint "could help" arrows. Hidden when the room gets busy.
  const potential = useMemo(() => {
    if (n > 40 || tight) return []
    const out: [Person, Person][] = []
    for (const g of people)
      for (const r of people)
        if (g.id !== r.id && g.give === r.need && g.is_sample === r.is_sample) out.push([g, r])
    return out
  }, [people, n])

  const curve = (from: string, to: string, bend = 0.28) => {
    const a = pos.get(from)
    const b = pos.get(to)
    if (!a || !b) return ''
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const qx = mx + (C - mx) * bend
    const qy = my + (C - my) * bend
    // Stop short of the target dot so the arrowhead stays visible.
    const dx = b.x - qx
    const dy = b.y - qy
    const d = Math.hypot(dx, dy) || 1
    const ex = b.x - (dx / d) * (dotR + 4)
    const ey = b.y - (dy / d) * (dotR + 4)
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`
  }

  const showLabel = (p: Person) => !compact && (n <= 24 || p.id === meId || loopMembers.has(p.id))

  return (
    <svg
      className={`graph${compact ? ' graph-compact' : ''}${tight ? ' graph-trio' : ''}`}
      viewBox={tight ? (compact ? '50 50 300 300' : '30 60 340 280') : `0 0 ${S} ${S}`}
      role="img"
      aria-label={label ?? `${n} people, ${loops.length} loops`}
    >
      <defs>
        <marker id="arrow-faint" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="arrow-faint" />
        </marker>
        <marker id="arrow-loop" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="arrow-loop" />
        </marker>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx={C} cy={C} r={R} className="ring" />


      <g className={`potential${focusKey ? ' is-faded' : ''}`}>
        {potential.map(([g, r]) => (
          <path key={`${g.id}>${r.id}`} d={curve(g.id, r.id, 0.4)} markerEnd="url(#arrow-faint)" />
        ))}
      </g>

      {loops.map((l) => {
        const k = loopKey(l)
        const done = committedIds(l, commits).size === 3
        const ids = [l.a, l.b, l.c]
        const pts = ids.map((id) => pos.get(id))
        if (pts.some((p) => !p)) return null
        const P = pts as { x: number; y: number }[]
        const gx = (P[0].x + P[1].x + P[2].x) / 3
        const gy = (P[0].y + P[1].y + P[2].y) / 3
        // Bulge each side away from the loop centre: a soft, rounded loop.
        const ctrl = (i: number, j: number) => {
          const mx = (P[i].x + P[j].x) / 2
          const my = (P[i].y + P[j].y) / 2
          return { x: mx + (mx - gx) * bulge, y: my + (my - gy) * bulge }
        }
        const bulge = tight ? 0.28 : 0.4
        const c01 = ctrl(0, 1)
        const c12 = ctrl(1, 2)
        const c20 = ctrl(2, 0)
        const f = (n: number) => n.toFixed(1)
        const fill = `M${f(P[0].x)} ${f(P[0].y)} Q${f(c01.x)} ${f(c01.y)} ${f(P[1].x)} ${f(P[1].y)} Q${f(c12.x)} ${f(c12.y)} ${f(P[2].x)} ${f(P[2].y)} Q${f(c20.x)} ${f(c20.y)} ${f(P[0].x)} ${f(P[0].y)}Z`
        const edge = (i: number, j: number, c: { x: number; y: number }) => {
          const dx = P[j].x - c.x
          const dy = P[j].y - c.y
          const d = Math.hypot(dx, dy) || 1
          const ex = P[j].x - (dx / d) * (dotR + 5)
          const ey = P[j].y - (dy / d) * (dotR + 5)
          return `M${f(P[i].x)} ${f(P[i].y)} Q${f(c.x)} ${f(c.y)} ${f(ex)} ${f(ey)}`
        }
        const dim = focusKey && focusKey !== k
        return (
          <g
            key={k}
            className={`loop${done ? ' is-done' : ''}${newKeys?.has(k) ? ' is-new' : ''}${dim ? ' is-dim' : ''}`}
            filter={done || newKeys?.has(k) ? 'url(#glow)' : undefined}
          >
            <path d={fill} className="loop-fill" />
            <path d={edge(0, 1, c01)} className="loop-edge" pathLength={1} markerEnd="url(#arrow-loop)" />
            <path d={edge(1, 2, c12)} className="loop-edge" pathLength={1} markerEnd="url(#arrow-loop)" />
            <path d={edge(2, 0, c20)} className="loop-edge" pathLength={1} markerEnd="url(#arrow-loop)" />
          </g>
        )
      })}

      {people.map((p) => {
        const q = pos.get(p.id)!
        const isMe = p.id === meId
        const inL = loopMembers.has(p.id)
        const lx = Math.cos(q.ang) * (dotR + 12)
        const ly = Math.sin(q.ang) * (dotR + 12)
        const anchor = Math.abs(Math.cos(q.ang)) < 0.3 ? 'middle' : Math.cos(q.ang) > 0 ? 'start' : 'end'
        return (
          <g
            key={p.id}
            className={`dot${isMe ? ' is-me' : ''}${inL ? ' in-loop' : ''}${committed.has(p.id) ? ' is-in' : ''}`}
            style={{ transform: `translate(${q.x}px, ${q.y}px)`, cursor: onPick ? 'pointer' : undefined }}
            onClick={onPick ? () => onPick(p) : undefined}
            role={onPick ? 'button' : undefined}
            tabIndex={onPick ? 0 : undefined}
            aria-label={onPick ? `Open ${p.name}` : undefined}
            onKeyDown={onPick ? (e) => (e.key === 'Enter' || e.key === ' ') && onPick(p) : undefined}
          >
            {onPick && <circle r={Math.max(dotR + 8, 22)} fill="transparent" />}
            <circle r={dotR} className="dot-core" style={compact ? undefined : { fill: SKILL_COLOR[p.give] }}>
              <title>{`${p.name}: gives ${p.give}, needs ${p.need}`}</title>
            </circle>
            {initials && (
              <text className="dot-initial" textAnchor="middle" dominantBaseline="central" fontSize={dotR * 0.95}>
                {p.name.replace(/^Sample\s+/i, '').trim().charAt(0).toUpperCase()}
              </text>
            )}
            {isMe && <circle r={dotR + 5} className="dot-me-ring" />}
            {showLabel(p) && (
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="dot-label"
              >
                {isMe ? 'You' : firstName(p.name.replace(/^Sample\s+/i, ''))}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
