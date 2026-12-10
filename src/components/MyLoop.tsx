import { useEffect, useMemo, useRef, useState } from 'react'
import { commitToLoop } from '../lib/actions'
import { committedIds, inLoop, loopKey, nearMiss, roles } from '../lib/loops'
import type { Commit, Loop, Person } from '../lib/types'
import { LoopGraph, firstName } from './LoopGraph'
import { joinUrl, shareInvite } from './Qr'
import { shareCard } from '../lib/card'
import { SKILL_ICON } from './Join'
import { unlocked } from '../lib/sound'

type Props = {
  me: Person
  people: Person[]
  loops: Loop[]
  commits: Commit[]
  contacts: Map<string, string>
  onChanged: () => void
}

function ContactValue({ value }: { value: string }) {
  const v = value.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return <a href={`mailto:${v}`}>{v}</a>
  if (/^https?:\/\/\S+$/i.test(v)) {
    return (
      <a href={v} target="_blank" rel="noopener noreferrer">
        {v.replace(/^https?:\/\//i, '')}
      </a>
    )
  }
  return <span>{v}</span>
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        } catch {
          /* clipboard blocked: the text is visible anyway */
        }
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  )
}

function ShareButton({ text }: { text: string }) {
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={async () => {
          const r = await shareInvite(text)
          setMsg(r === 'copied' ? 'Link copied. Send it to them.' : r === 'failed' ? 'Could not share. Show them the QR on the Room screen.' : null)
        }}
      >
        Invite someone who fits
      </button>
      {msg && <p className="fine">{msg}</p>}
    </>
  )
}

function LoopCard({
  loop,
  me,
  byId,
  commits,
  contacts,
  onChanged,
}: {
  loop: Loop
  me: Person
  byId: Map<string, Person>
  commits: Commit[]
  contacts: Map<string, string>
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { helps, helpedBy } = roles(loop, me.id)
  const out = byId.get(helps)
  const inn = byId.get(helpedBy)
  const inIds = committedIds(loop, commits)
  const count = inIds.size
  const imIn = inIds.has(me.id)
  const done = count === 3
  // Celebrate the moment the third person taps in (not on reload of a done loop).
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) {
      unlocked()
      navigator.vibrate?.([60, 40, 60, 40, 120])
    }
    wasDone.current = done
  }, [done])
  if (!out || !inn) return null

  // Order the mini graph so "you" sit on top: me -> helps -> helpedBy.
  const trio = [me, out, inn]

  async function commit() {
    setBusy(true)
    setError(null)
    try {
      await commitToLoop(loop, me.id)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const waitingOn = [me, out, inn].filter((p) => !inIds.has(p.id) && p.id !== me.id)

  return (
    <article className={`card loop-card${done ? ' is-done' : ''}`}>
      <div className="loop-card-graph">
        <LoopGraph
          people={trio}
          loops={[loop]}
          commits={commits}
          meId={me.id}
          tight
          label={`Your loop with ${out.name} and ${inn.name}`}
        />
      </div>

      <ul className="flow">
        <li>
          <span className="flow-tag give">You give</span>
          <span>
            <strong>{me.give}</strong> to <strong>{out.name}</strong>
          </span>
        </li>
        <li>
          <span className="flow-tag pass">Then</span>
          <span>
            <strong>{firstName(out.name)}</strong> gives <strong>{out.give}</strong> to{' '}
            <strong>{firstName(inn.name)}</strong>
          </span>
        </li>
        <li>
          <span className="flow-tag get">You get</span>
          <span>
            <strong>{me.need}</strong> from <strong>{inn.name}</strong>
          </span>
        </li>
      </ul>

      <div className="consent" aria-live="polite">
        <div className="consent-row">
          {trio.map((p) => (
            <span key={p.id} className={`consent-pill${inIds.has(p.id) ? ' on' : ''}`}>
              <span className="consent-check" aria-hidden>
                {inIds.has(p.id) ? '✓' : ''}
              </span>
              {p.id === me.id ? 'You' : firstName(p.name)}
            </span>
          ))}
        </div>
        <p className="consent-count">
          <strong>{count} of 3</strong> in
        </p>
      </div>

      {!done && !imIn && (
        <>
          <button className="btn btn-primary btn-block" onClick={commit} disabled={busy}>
            {busy ? 'Saving…' : "I'm in"}
          </button>
          <p className="fine">Contacts unlock only when all three of you tap “I'm in”.</p>
        </>
      )}
      {!done && imIn && (
        <p className="waiting">
          You're in. Waiting for {waitingOn.map((p) => firstName(p.name)).join(' and ')}.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {done && (
        <div className="unlocked">
          <p className="unlocked-title">Loop complete. Say hi.</p>
          {[out, inn].map((p) => {
            const c = contacts.get(p.id)
            return (
              <div key={p.id} className="contact-row">
                <div>
                  <p className="contact-name">{p.name}</p>
                  <p className="contact-value">{c ? <ContactValue value={c} /> : 'Loading…'}</p>
                </div>
                {c && <CopyButton text={c} />}
              </div>
            )
          })}
        </div>
      )}
    </article>
  )
}

export function MyLoop({ me, people, loops, commits, contacts, onChanged }: Props) {
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
  const mine = useMemo(() => {
    const ls = loops.filter((l) => inLoop(l, me.id))
    // Most progress first, so a nearly done loop is what you see.
    return ls.sort((x, y) => committedIds(y, commits).size - committedIds(x, commits).size)
  }, [loops, me.id, commits])
  const [idx, setIdx] = useState(0)
  const current = mine[Math.min(idx, mine.length - 1)]
  const near = useMemo(() => nearMiss(me, people), [me, people])
  const [cardBusy, setCardBusy] = useState(false)
  const [cardMsg, setCardMsg] = useState<string | null>(null)

  async function onShareCard() {
    setCardBusy(true)
    setCardMsg(null)
    let status = 'Looking for my loop of three'
    if (current) {
      const { helps, helpedBy } = roles(current, me.id)
      const names = [byId.get(helps), byId.get(helpedBy)].map((p) => firstName(p?.name ?? '?'))
      status =
        committedIds(current, commits).size === 3
          ? `Loop complete with ${names.join(' & ')} ✓`
          : `In a loop with ${names.join(' & ')}`
    }
    try {
      const r = await shareCard({
        name: me.name,
        give: me.give,
        need: me.need,
        giveIcon: SKILL_ICON[me.give],
        needIcon: SKILL_ICON[me.need],
        status,
        url: joinUrl(),
      })
      if (r === 'downloaded') setCardMsg('Card saved. Post it to your story.')
    } catch {
      setCardMsg('Could not make the card.')
    } finally {
      setCardBusy(false)
    }
  }

  return (
    <section className="me">
      <header className="me-head">
        <p className="eyebrow">Your card</p>
        <h1>{me.name}</h1>
        <p className="me-skills">
          <span className="tag give">
            {SKILL_ICON[me.give]} Gives {me.give}
          </span>
          <span className="tag get">
            {SKILL_ICON[me.need]} Needs {me.need}
          </span>
        </p>
        <div className="me-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onShareCard} disabled={cardBusy}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {cardBusy ? 'Making card…' : 'Share my card'}
          </button>
          {cardMsg && <span className="fine">{cardMsg}</span>}
        </div>
      </header>

      {current ? (
        <>
          <div className="section-head">
            <h2>Your loop</h2>
            {mine.length > 1 && (
              <div className="pager" role="group" aria-label="Your loops">
                {mine.map((l, i) => (
                  <button
                    key={loopKey(l)}
                    className="pager-dot"
                    aria-pressed={l === current}
                    aria-label={`Loop ${i + 1} of ${mine.length}`}
                    onClick={() => setIdx(i)}
                  />
                ))}
              </div>
            )}
          </div>
          <LoopCard
            key={loopKey(current)}
            loop={current}
            me={me}
            byId={byId}
            commits={commits}
            contacts={contacts}
            onChanged={onChanged}
          />
        </>
      ) : (
        <article className="card near">
          {near.kind === 'chain' && (
            <>
              <p className="near-title">Almost a loop</p>
              <p>
                You can help <strong>{near.helps.name}</strong> with {near.helps.need}.
              </p>
              <p className="missing">
                Missing: someone who needs <strong>{near.missingNeed}</strong> and can give{' '}
                <strong>{near.missingGive}</strong>.
              </p>
              <ShareButton
                text={`Need ${near.missingNeed} help and good at ${near.missingGive}? Join my help loop:`}
              />
            </>
          )}
          {near.kind === 'helped' && (
            <>
              <p className="near-title">Almost a loop</p>
              <p>
                <strong>{near.helper.name}</strong> can help you with {near.helper.give}.
              </p>
              <p className="missing">
                Missing: someone who needs <strong>{near.missingNeed}</strong> and can give{' '}
                <strong>{near.missingGive}</strong>.
              </p>
              <ShareButton
                text={`Need ${near.missingNeed} help and good at ${near.missingGive}? Join my help loop:`}
              />
            </>
          )}
          {near.kind === 'swap' && (
            <>
              <p className="near-title">Direct swap</p>
              <p>
                You and <strong>{near.other.name}</strong> can help each other: your{' '}
                {me.give} for their {near.other.give}. Look for them in the room.
              </p>
              <p className="fine">Loops of three unlock contacts. Swaps don't, yet.</p>
            </>
          )}
          {near.kind === 'none' && (
            <>
              <p className="near-title">You're on the map</p>
              <p>We'll light up when your loop appears. Keep this tab open.</p>
              <ShareButton text={`I can give ${me.give} and I need ${me.need}. Join the help loop:`} />
            </>
          )}
        </article>
      )}
    </section>
  )
}
