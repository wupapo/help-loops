import { useMemo } from 'react'
import { committedIds, loopEdges, loopKey } from '../lib/loops'
import type { Commit, Loop, Person } from '../lib/types'

type Props = {
  people: Person[]
  loops: Loop[]
  commits: Commit[]
  meId?: string | null
  newKeys?: Set<string>
  focusKey?: string | null
  label?: string
}

const S = 400
const C = S / 2

export function firstName(name: string, max = 11) {
  const f = name.trim().split(/\s+/)[0] ?? name
  return f.length > max ? `${f.slice(0, max - 1)}…` : f
}

export function LoopGraph({ people, loops, commits, meId, newKeys, focusKey, label }: Props) {
  const n = people.length
  const R = n <= 3 ? 110 : 138
  const dotR = n > 40 ? 4.5 : n > 24 ? 6 : 8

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
    if (n > 40) return []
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

  const showLabel = (p: Person) => n <= 24 || p.id === meId || loopMembers.has(p.id)

  return (
    <svg
      className="graph"
      viewBox={`0 0 ${S} ${S}`}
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

      {n === 0 && (
        <text x={C} y={C} className="empty-text" textAnchor="middle" dominantBaseline="middle">
          Waiting for the first dot
        </text>
      )}

      <g className="potential">
        {potential.map(([g, r]) => (
          <path key={`${g.id}>${r.id}`} d={curve(g.id, r.id, 0.4)} markerEnd="url(#arrow-faint)" />
        ))}
      </g>

      {loops.map((l) => {
        const k = loopKey(l)
        const done = committedIds(l, commits).size === 3
        const pts = [l.a, l.b, l.c].map((id) => pos.get(id)).filter(Boolean) as { x: number; y: number }[]
        if (pts.length < 3) return null
        const dim = focusKey && focusKey !== k
        return (
          <g
            key={k}
            className={`loop${done ? ' is-done' : ''}${newKeys?.has(k) ? ' is-new' : ''}${dim ? ' is-dim' : ''}`}
            filter={done || newKeys?.has(k) ? 'url(#glow)' : undefined}
          >
            <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} className="loop-fill" />
            {loopEdges(l).map(([f, t]) => (
              <path key={`${f}>${t}`} d={curve(f, t, 0.12)} className="loop-edge" pathLength={1} markerEnd="url(#arrow-loop)" />
            ))}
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
            style={{ transform: `translate(${q.x}px, ${q.y}px)` }}
          >
            <circle r={dotR} className="dot-core">
              <title>{`${p.name}: gives ${p.give}, needs ${p.need}`}</title>
            </circle>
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
