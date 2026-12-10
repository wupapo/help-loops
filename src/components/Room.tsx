import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { committedIds, loopEdges, loopKey, wantedProfiles } from '../lib/loops'
import type { Commit, Loop, Person, Skill } from '../lib/types'
import { SKILL_ICON } from './Join'
import { LoopGraph, firstName } from './LoopGraph'
import { Qr, joinUrl } from './Qr'
import { InviteSheet } from './InviteSheet'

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
              <dd>{real.length}</dd>
            </div>
            <div>
              <dt>Loops</dt>
              <dd>{realLoops.length}</dd>
            </div>
            <div>
              <dt>Unlocked</dt>
              <dd>{done}</dd>
            </div>
          </dl>

          {wanted.length > 0 && (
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
          <div className="graph-wrap">
            <LoopGraph
              people={real}
              loops={realLoops}
              commits={commits}
              meId={meId}
              newKeys={newKeys}
              onPick={onPick}
              label={`${real.length} people, ${realLoops.length} loops`}
            />
            {real.length === 0 && (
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
        </div>
      </div>

      {sampleLoops.length > 0 && (
        <article className="card sample">
          <div className="sample-graph">
            <LoopGraph
              people={samples}
              loops={sampleLoops}
              commits={[]}
              compact
              tight
              label="Sample loop: Mina, Joon and Lee"
            />
          </div>
          <div>
            <p className="eyebrow">Sample · not real people</p>
            <p className="sample-text">
              {loopEdges(sampleLoops[0]).map(([g, r]) => {
                const giver = byId.get(g)
                const taker = byId.get(r)
                if (!giver || !taker) return null
                const short = (x: Person) => firstName(x.name.replace(/^Sample\s+/i, ''))
                return (
                  <span key={g} className="sample-line">
                    <strong>{short(giver)}</strong> gives {giver.give} to {short(taker)}
                  </span>
                )
              })}
            </p>
            <p className="fine">Nobody waits for a favour back. Help flows around the loop.</p>
          </div>
        </article>
      )}
    </section>
  )
}
