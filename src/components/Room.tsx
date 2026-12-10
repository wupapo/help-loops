import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { committedIds, loopEdges, loopKey, wantedProfiles } from '../lib/loops'
import type { Commit, Loop, Person, Skill } from '../lib/types'
import { SKILL_ICON } from './Join'
import { LoopGraph, firstName } from './LoopGraph'
import { Qr, joinUrl } from './Qr'
import { InviteSheet } from './InviteSheet'
import { Avatar } from './PersonSheet'

type Props = {
  people: Person[]
  loops: Loop[]
  commits: Commit[]
  meId: string | null
  big?: boolean
  onPick?: (p: Person) => void
}

type Flash = { key: string; names: string }

export function Room({ people, loops, commits, meId, big, onPick }: Props) {
  const real = useMemo(() => people.filter((p) => !p.is_sample), [people])
  const samples = useMemo(() => people.filter((p) => p.is_sample), [people])
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
  const sampleIds = useMemo(() => new Set(samples.map((p) => p.id)), [samples])
  const realLoops = useMemo(() => loops.filter((l) => !sampleIds.has(l.a)), [loops, sampleIds])
  const sampleLoops = useMemo(() => loops.filter((l) => sampleIds.has(l.a)), [loops, sampleIds])
  const done = realLoops.filter((l) => committedIds(l, commits).size === 3).length

  // Light up loops that appear while we watch (not the ones already there on load).
  const seen = useRef<Set<string> | null>(null)
  const [newKeys, setNewKeys] = useState<Set<string>>(new Set())
  const [flash, setFlash] = useState<Flash | null>(null)
  useEffect(() => {
    const keys = realLoops.map(loopKey)
    if (seen.current === null) {
      seen.current = new Set(keys)
      return
    }
    const fresh = realLoops.filter((l) => !seen.current!.has(loopKey(l)))
    fresh.forEach((l) => seen.current!.add(loopKey(l)))
    if (!fresh.length) return
    const ks = new Set(fresh.map(loopKey))
    setNewKeys(ks)
    const l = fresh[0]
    const names = [l.a, l.b, l.c].map((id) => firstName(byId.get(id)?.name ?? '?')).join(' → ')
    setFlash({ key: loopKey(l), names })
    const t1 = window.setTimeout(() => setNewKeys(new Set()), 3200)
    const t2 = window.setTimeout(() => setFlash(null), 5200)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [realLoops, byId])

  const wanted = useMemo(() => wantedProfiles(people), [people])
  // Live = real people only. Demo = the labeled Sample people, who only loop with each other.
  const [mode, setMode] = useState<'live' | 'demo'>('live')
  const demo = mode === 'demo'
  const shown = demo ? samples : real
  const shownLoops = demo ? sampleLoops : realLoops
  const [focus, setFocus] = useState<string | null>(null)

  const url = joinUrl()
  const [inviteOpen, setInviteOpen] = useState(false)
  const closeInvite = useCallback(() => setInviteOpen(false), [])

  return (
    <section className={`room${big ? ' room-big' : ''}`}>
      <InviteSheet
        open={inviteOpen}
        onClose={closeInvite}
        message="🔁 Pick one thing you give and one thing you need. We find loops of three people who help each other. Join the room:"
      />
      {flash && (
        <div className="flash" role="status" key={flash.key}>
          <span className="flash-dot" aria-hidden />A loop just lit up: <strong>{flash.names}</strong>
        </div>
      )}

      <div className="room-grid">
        <aside className="room-side">
          {big && (
            <div className="screen-title">
              <h1>
                Everyone gives.
                <br />
                <span className="accent">Everyone gets.</span>
              </h1>
              <p className="lede">Pick one thing you give and one you need. We find loops of three.</p>
            </div>
          )}
          <div className="qr-card">
            <Qr url={url} size={big ? 260 : 180} />
            <div>
              <p className="qr-title">Scan to join</p>
              <p className="qr-url">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
              {!big && (
                <div className="qr-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)}>
                    Invite
                  </button>
                </div>
              )}
            </div>
          </div>

          <dl className="stats">
            <div>
              <dt>People</dt>
              <dd>{shown.length}</dd>
            </div>
            <div>
              <dt>Loops</dt>
              <dd>{shownLoops.length}</dd>
            </div>
            <div>
              <dt>Unlocked</dt>
              <dd>{demo ? 0 : done}</dd>
            </div>
          </dl>

          {!demo && wanted.length > 0 && (
            <div className="wanted">
              <p className="wanted-title">
                <span className="live-dot" aria-hidden /> Wanted right now
              </p>
              <ul>
                {wanted.map((w) => (
                  <li key={`${w.need}|${w.give}`}>
                    <span className="wanted-who">
                      Needs <b>{SKILL_ICON[w.need as Skill]} {w.need}</b>
                      <br />
                      gives <b>{SKILL_ICON[w.give as Skill]} {w.give}</b>
                    </span>
                    <span className="wanted-n">
                      closes <b>{w.closes}</b> {w.closes === 1 ? 'loop' : 'loops'}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="fine">That's you? Scan and join: your loop is waiting.</p>
            </div>
          )}
        </aside>

        <div className="room-main">
          {!big && (
            <div className="seg room-seg" role="tablist" aria-label="Which room">
              <button role="tab" aria-selected={!demo} onClick={() => { setMode('live'); setFocus(null) }}>
                <span className="live-dot" aria-hidden /> Live room · {real.length}
              </button>
              <button role="tab" aria-selected={demo} onClick={() => { setMode('demo'); setFocus(null) }}>
                Demo room · {samples.length}
              </button>
            </div>
          )}
          {demo && (
            <p className="demo-note">
              <b>Sample people, not real.</b> This is how a busy room looks. Samples never loop with real
              people and can't be liked.
            </p>
          )}
          <div className="graph-wrap">
            <LoopGraph
              people={shown}
              loops={shownLoops}
              commits={commits}
              meId={demo ? null : meId}
              newKeys={demo ? undefined : newKeys}
              focusKey={focus}
              onPick={onPick}
              label={`${shown.length} people, ${shownLoops.length} loops`}
            />
            {shown.length === 0 && (
              <p className="graph-empty">
                <strong>Waiting for the first dot</strong>
                <br />
                Scan the code. Your dot shows up here.
              </p>
            )}
          </div>
          <p className="legend">
            <span className="lg lg-dot" /> colour = what they give
            <span className="lg lg-faint" /> could help
            <span className="lg lg-loop" /> loop
            <span className="lg lg-done" /> all three in
          </p>
          <LoopList
            loops={shownLoops}
            byId={byId}
            commits={commits}
            demo={demo}
            focus={focus}
            onFocus={setFocus}
            onTryDemo={() => setMode('demo')}
          />
        </div>
      </div>

    </section>
  )
}

function LoopList({
  loops,
  byId,
  commits,
  demo,
  focus,
  onFocus,
  onTryDemo,
}: {
  loops: Loop[]
  byId: Map<string, Person>
  commits: Commit[]
  demo: boolean
  focus: string | null
  onFocus: (k: string | null) => void
  onTryDemo: () => void
}) {
  const short = (id: string) => firstName((byId.get(id)?.name ?? '?').replace(/^Sample\s+/i, ''))
  const sorted = [...loops].sort((x, y) => committedIds(y, commits).size - committedIds(x, commits).size)
  return (
    <section className="card loops-card">
      <div className="section-head">
        <h2>
          Loops <span className="count-pill">{loops.length}</span>
        </h2>
        {focus && (
          <button type="button" className="text-btn" onClick={() => onFocus(null)}>
            Show all
          </button>
        )}
      </div>
      {loops.length === 0 ? (
        <div className="loops-empty">
          <p className="fine">No loops yet. Each new person makes one more likely.</p>
          {!demo && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onTryDemo}>
              See a busy demo room
            </button>
          )}
        </div>
      ) : (
        <ul className="loops-list">
          {sorted.map((l) => {
            const k = loopKey(l)
            const n = committedIds(l, commits).size
            return (
              <li key={k}>
                <button
                  type="button"
                  className={`loop-row${focus === k ? ' is-focus' : ''}`}
                  aria-pressed={focus === k}
                  onClick={() => onFocus(focus === k ? null : k)}
                >
                  <span className="loop-avatars" aria-hidden>
                    {loopEdges(l).map(([g]) => {
                      const p = byId.get(g)
                      return p ? <Avatar key={g} p={p} size={30} /> : null
                    })}
                  </span>
                  <span className="loop-text">
                    <span className="loop-names">
                      {short(l.a)} → {short(l.b)} → {short(l.c)}
                    </span>
                    <span className="loop-skills">
                      {loopEdges(l)
                        .map(([g]) => SKILL_ICON[(byId.get(g)?.give ?? 'Design') as Skill])
                        .join(' → ')}
                    </span>
                  </span>
                  <span className={`loop-in${n === 3 ? ' is-done' : ''}`}>{n === 3 ? '🔓 open' : `${n}/3 in`}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
