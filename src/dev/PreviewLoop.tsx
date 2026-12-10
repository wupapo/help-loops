// Dev-only screen (never in production builds): renders the loop card with mock people
// so the poster, celebration and contacts can be checked without real accounts.
import { useState } from 'react'
import { LoopCard } from '../components/MyLoop'
import type { Commit, Person } from '../lib/types'

const t = '2026-12-10T10:00:00Z'
const P: Person[] = [
  { id: 'a', user_id: null, name: 'Minji Park', give: 'Frontend', need: 'AI', is_sample: false, created_at: t },
  { id: 'b', user_id: null, name: 'Hyun', give: 'AI', need: 'Pitching', is_sample: false, created_at: t },
  { id: 'c', user_id: null, name: 'Sora', give: 'Pitching', need: 'Frontend', is_sample: false, created_at: t },
]
const loop = { a: 'a', b: 'b', c: 'c' }

export function PreviewLoop() {
  const [n, setN] = useState(2)
  const commits: Commit[] = P.slice(0, n).map((p) => ({ ...loop, person_id: p.id, created_at: t }))
  const contacts = new Map([
    ['b', '@hyun.builds'],
    ['c', 'sora@example.com'],
  ])
  return (
    <section className="me">
      <p className="banner">Dev preview with mock data. Not in production.</p>
      <div className="seg">
        {[1, 2, 3].map((k) => (
          <button key={k} aria-selected={n === k} onClick={() => setN(k)}>
            {k} of 3 in
          </button>
        ))}
      </div>
      <LoopCard loop={loop} me={P[0]} byId={new Map(P.map((p) => [p.id, p]))} commits={commits} contacts={contacts} onChanged={() => {}} />
    </section>
  )
}
