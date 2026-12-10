import { useMemo, useState } from 'react'
import { RELATION_LABEL, relation, type Relation } from '../lib/loops'
import { SKILLS, type Like, type Loop, type Person, type Skill } from '../lib/types'
import { SKILL_ICON } from './Join'
import { Avatar, LikeButton } from './PersonSheet'

type Props = {
  me: Person | null
  people: Person[]
  loops: Loop[]
  likes: Like[]
  onOpen: (p: Person) => void
  onChanged: () => void
}

type View = 'match' | 'top' | 'new'

// Lower is more relevant to me.
const RANK: Record<Relation, number> = { self: 9, loop: 0, swap: 1, 'helps-me': 2, 'i-help': 3, none: 5 }
const PAGE = 40

export function People({ me, people, loops, likes, onOpen, onChanged }: Props) {
  const [view, setView] = useState<View>(me ? 'match' : 'top')
  const [q, setQ] = useState('')
  const [skill, setSkill] = useState<Skill | null>(null)
  const [limit, setLimit] = useState(PAGE)

  const real = useMemo(() => people.filter((p) => !p.is_sample), [people])
  const likeCount = useMemo(() => {
    const m = new Map<string, number>()
    likes.forEach((l) => m.set(l.to_person, (m.get(l.to_person) ?? 0) + 1))
    return m
  }, [likes])
  const mutual = useMemo(() => {
    if (!me) return new Set<string>()
    const iLike = new Set(likes.filter((l) => l.from_person === me.id).map((l) => l.to_person))
    return new Set(likes.filter((l) => l.to_person === me.id && iLike.has(l.from_person)).map((l) => l.from_person))
  }, [likes, me])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const rows = real
      .filter((p) => !term || p.name.toLowerCase().includes(term))
      .filter((p) => !skill || p.give === skill || p.need === skill)
      .map((p) => ({ p, rel: relation(me, p, loops), likes: likeCount.get(p.id) ?? 0 }))
    rows.sort((a, b) => {
      if (view === 'top') return b.likes - a.likes || a.p.name.localeCompare(b.p.name)
      if (view === 'new') return b.p.created_at.localeCompare(a.p.created_at)
      return RANK[a.rel] - RANK[b.rel] || b.likes - a.likes
    })
    return rows
  }, [real, q, skill, view, me, loops, likeCount])

  const matches = me ? list.filter((r) => ['loop', 'swap', 'helps-me', 'i-help'].includes(r.rel)).length : 0

  return (
    <section className="people">
      <header className="page-head">
        <p className="eyebrow">{real.length} in the room</p>
        <h1>People</h1>
        <p className="lede">
          {me
            ? matches > 0
              ? `${matches} ${matches === 1 ? 'person fits' : 'people fit'} you. Tap anyone to see their card. Like the people you want to meet.`
              : 'Tap anyone to see their card. Likes are votes: the most liked rise to the top.'
            : 'Join to see who fits you and to like people.'}
        </p>
      </header>

      <div className="people-tools">
        <label className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setLimit(PAGE)
            }}
            placeholder="Search by name"
            aria-label="Search people by name"
            enterKeyHint="search"
          />
        </label>
        <div className="seg" role="tablist" aria-label="Sort people">
          {me && (
            <button role="tab" aria-selected={view === 'match'} onClick={() => setView('match')}>
              For you
            </button>
          )}
          <button role="tab" aria-selected={view === 'top'} onClick={() => setView('top')}>
            Most liked
          </button>
          <button role="tab" aria-selected={view === 'new'} onClick={() => setView('new')}>
            Newest
          </button>
        </div>
        <div className="skill-filter" role="group" aria-label="Filter by skill">
          {SKILLS.map((s) => (
            <button
              key={s}
              type="button"
              className="mini-chip"
              aria-pressed={skill === s}
              onClick={() => {
                setSkill(skill === s ? null : s)
                setLimit(PAGE)
              }}
            >
              {SKILL_ICON[s]} {s}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card empty">
          <p className="near-title">{real.length === 0 ? 'Nobody here yet' : 'No one matches that'}</p>
          <p className="fine">{real.length === 0 ? 'Be the first dot. Share the QR from the Room.' : 'Try another name or skill.'}</p>
        </div>
      ) : (
        <ul className="plist">
          {list.slice(0, limit).map(({ p, rel, likes: n }, i) => {
            const label = RELATION_LABEL[rel]
            return (
              <li key={p.id}>
                <div className="prow">
                  <button type="button" className="prow-hit" onClick={() => onOpen(p)}>
                  {view === 'top' && n > 0 && i < 3 && <span className="rank">{i + 1}</span>}
                  <Avatar p={p} />
                  <span className="prow-main">
                    <span className="prow-name">
                      {p.name}
                      {mutual.has(p.id) && <span className="mutual" title="You like each other">💚 mutual</span>}
                    </span>
                    <span className="prow-skills">
                      <span className="give-word">{SKILL_ICON[p.give]} {p.give}</span>
                      <span className="arrow" aria-hidden>·</span>
                      <span className="need-word">needs {p.need}</span>
                    </span>
                    {label && rel !== 'self' && <span className={`rel rel-${rel}`}>{label}</span>}
                    {rel === 'self' && <span className="rel rel-self">You</span>}
                  </span>
                  </button>
                  <LikeButton me={me} p={p} likes={likes} onChanged={onChanged} compact />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {list.length > limit && (
        <button type="button" className="btn btn-secondary btn-block" onClick={() => setLimit(limit + PAGE)}>
          Show {Math.min(PAGE, list.length - limit)} more
        </button>
      )}
    </section>
  )
}
