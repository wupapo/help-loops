import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { commitToLoop } from '../lib/actions'
import { committedIds, inLoop, loopKey, nearMiss, roles } from '../lib/loops'
import type { Commit, Loop, Person } from '../lib/types'
import { LoopGraph, firstName } from './LoopGraph'
import { joinUrl } from './Qr'
import { makeCard, makeLoopCard, shareBlob, shareCardBlob } from '../lib/card'
import { SKILL_COLOR } from '../lib/types'
import { InviteSheet } from './InviteSheet'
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

/** Turn a free-text contact into the best one-tap action. */
function contactAction(raw: string): { href: string; label: string } | null {
  const v = raw.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { href: `mailto:${v}`, label: 'Email' }
  if (/^https?:\/\/\S+$/i.test(v)) return { href: v, label: 'Open' }
  const ig = v.match(/(?:instagram\.com\/|^ig[:\s]*@?|^@)([A-Za-z0-9._]{2,30})$/i)
  if (ig) return { href: `https://instagram.com/${ig[1]}`, label: 'Instagram' }
  const tel = v.replace(/[\s()-]/g, '')
  if (/^\+?\d{8,15}$/.test(tel)) return { href: `tel:${tel}`, label: 'Call' }
  return null
}

function ContactRow({ p, value, hello }: { p: Person; value?: string; hello: string }) {
  const action = value ? contactAction(value) : null
  return (
    <div className="contact-row">
      <div className="contact-main">
        <p className="contact-name">{p.name}</p>
        <p className="contact-value">{value ?? 'Loading…'}</p>
      </div>
      {value && (
        <div className="contact-actions">
          {action && (
            <a className="btn btn-primary btn-sm" href={action.href} target="_blank" rel="noopener noreferrer">
              {action.label}
            </a>
          )}
          <CopyButton text={value} />
        </div>
      )}
      {value && (
        <div className="hello">
          <p className="hello-text">“{hello}”</p>
          <CopyButton text={hello} label="Copy hello" />
        </div>
      )}
    </div>
  )
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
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
      {done ? 'Copied ✓' : label}
    </button>
  )
}

function InviteButton({ text, lookingFor }: { text: string; lookingFor?: string }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" className="btn btn-go btn-block btn-lg" onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path d="M15 19a6 6 0 0 0-12 0M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Invite someone who fits
      </button>
      <InviteSheet open={open} onClose={close} message={text} lookingFor={lookingFor} />
    </>
  )
}

/** The story card, visible right here, with share and save. */
function MyCard({ me, status }: { me: Person; status: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let url: string | null = null
    let live = true
    makeCard({
      name: me.name,
      give: me.give,
      need: me.need,
      giveIcon: SKILL_ICON[me.give],
      needIcon: SKILL_ICON[me.need],
      status,
      url: joinUrl(),
    })
      .then((b) => {
        if (!live) return
        url = URL.createObjectURL(b)
        setBlob(b)
        setSrc(url)
      })
      .catch(() => live && setMsg('Could not draw your card.'))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [me.name, me.give, me.need, status])

  return (
    <section className="card my-card">
      <div className="section-head">
        <h2>Your card</h2>
        <span className="fine">Post it. People scan it to join.</span>
      </div>
      <div className="card-frame">
        {src ? (
          <img src={src} alt={`Share card: ${me.name} gives ${me.give} and needs ${me.need}`} />
        ) : (
          <div className="card-skel" aria-busy="true" />
        )}
      </div>
      <div className="card-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!blob}
          onClick={async () => {
            if (!blob) return
            const r = await shareCardBlob(blob, me)
            setMsg(r === 'downloaded' ? 'Saved to your downloads.' : null)
          }}
        >
          Share card
        </button>
        {src && (
          <a className="btn btn-secondary" href={src} download="human-api-card.png">
            Save image
          </a>
        )}
      </div>
      {msg && <p className="fine center">{msg}</p>}
    </section>
  )
}

export function LoopCard({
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
  const [celebrate, setCelebrate] = useState(false)
  useEffect(() => {
    if (done && !wasDone.current) {
      unlocked()
      navigator.vibrate?.([60, 40, 60, 40, 120])
      setCelebrate(true)
    }
    wasDone.current = done
  }, [done])

  // The loop poster: all three around one ring. Redrawn when consent changes.
  const [poster, setPoster] = useState<{ url: string; blob: Blob } | null>(null)
  const order = [loop.a, loop.b, loop.c].map((id) => byId.get(id))
  const orderKey = order.map((p) => p?.id).join()
  useEffect(() => {
    if (order.some((p) => !p)) return
    let url: string | null = null
    let live = true
    makeLoopCard({
      people: (order as Person[]).map((p) => ({
        name: p.name,
        give: p.give,
        need: p.need,
        color: SKILL_COLOR[p.give],
        icon: SKILL_ICON[p.give],
      })),
      done,
      inCount: count,
      url: joinUrl(),
    }).then((blob) => {
      if (!live) return
      url = URL.createObjectURL(blob)
      setPoster({ url, blob })
    })
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey, done, count])
  const sharePoster = () =>
    poster &&
    shareBlob(
      poster.blob,
      'our-help-loop.png',
      done
        ? `🔁 We closed a help loop! Everyone gives, everyone gets. Find yours: ${joinUrl()}`
        : `🔁 We're a help loop of three, ${count}/3 in. Find yours: ${joinUrl()}`,
    )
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
        <div className="unlocked" id="contacts">
          <p className="unlocked-title">🔓 Loop complete. Say hi.</p>
          <ContactRow
            p={out}
            value={contacts.get(out.id)}
            hello={`Hi ${firstName(out.name)}! HUMAN API put us in a loop: I can help you with ${me.give}. Where are you? Let's meet for 10 minutes.`}
          />
          <ContactRow
            p={inn}
            value={contacts.get(inn.id)}
            hello={`Hi ${firstName(inn.name)}! HUMAN API put us in a loop: you could help me with ${me.need}, and I'm helping ${firstName(out.name)}. Got 10 minutes?`}
          />
        </div>
      )}

      <div className="poster">
        <div className="poster-frame">
          {poster ? (
            <img src={poster.url} alt="Your loop poster: the three of you around one ring" />
          ) : (
            <div className="card-skel" aria-busy="true" />
          )}
        </div>
        <div className="poster-side">
          <p className="poster-title">{done ? 'Show off your loop' : 'Your loop poster'}</p>
          <p className="fine">
            {done
              ? 'Post it. Every share brings in people who close the next loop.'
              : 'Share it to nudge the others to tap “I’m in”.'}
          </p>
          <button type="button" className="btn btn-primary btn-sm" disabled={!poster} onClick={sharePoster}>
            Share our loop
          </button>
        </div>
      </div>

      {celebrate && (
        <div className="celebrate" role="dialog" aria-modal="true" aria-label="Loop complete" onClick={() => setCelebrate(false)}>
          <div className="celebrate-inner" onClick={(e) => e.stopPropagation()}>
            <svg className="celebrate-mark" viewBox="-60 -60 120 120" aria-hidden>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
                <circle
                  key={i}
                  className="spark"
                  r="3"
                  cx={Math.cos((i * Math.PI) / 6) * 52}
                  cy={Math.sin((i * Math.PI) / 6) * 52}
                  style={{ animationDelay: `${i * 30}ms`, fill: ['#22c55e', '#fbbf24', '#818cf8'][i % 3] }}
                />
              ))}
              {order.map((p, i) => (
                <circle
                  key={p?.id ?? i}
                  className={`cel-p cel-${i}`}
                  r="18"
                  cx={[0, -11.1, 11.1][i]}
                  cy={[-12.4, 6.4, 6.4][i]}
                  fill={p ? SKILL_COLOR[p.give] : '#ccc'}
                />
              ))}
            </svg>
            <h2>Loop complete!</h2>
            <p>
              You, {firstName(out.name)} and {firstName(inn.name)} all said yes. Contacts are unlocked.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block btn-lg"
              onClick={() => {
                setCelebrate(false)
                window.setTimeout(() => document.getElementById('contacts')?.scrollIntoView({ behavior: 'smooth' }), 100)
              }}
            >
              See contacts
            </button>
            <button type="button" className="btn btn-secondary btn-block" onClick={sharePoster} disabled={!poster}>
              Share our loop
            </button>
          </div>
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
  const pulse = useMemo(() => {
    const peers = people.filter((p) => !p.is_sample && p.id !== me.id)
    return {
      room: peers.length + 1,
      needMine: peers.filter((p) => p.need === me.give).length,
      giveMine: peers.filter((p) => p.give === me.need).length,
    }
  }, [people, me])
  let cardStatus = 'Looking for my loop of three'
  if (current) {
    const { helps, helpedBy } = roles(current, me.id)
    const names = [byId.get(helps), byId.get(helpedBy)].map((p) => firstName(p?.name ?? '?'))
    cardStatus =
      committedIds(current, commits).size === 3
        ? `Loop complete with ${names.join(' & ')} ✓`
        : `In a loop with ${names.join(' & ')}`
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
          <dl className="pulse">
            <div>
              <dt>in the room</dt>
              <dd>{pulse.room}</dd>
            </div>
            <div className="pulse-give">
              <dt>need your {me.give}</dt>
              <dd>{pulse.needMine}</dd>
            </div>
            <div className="pulse-need">
              <dt>give {me.need}</dt>
              <dd>{pulse.giveMine}</dd>
            </div>
          </dl>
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
              <InviteButton
                lookingFor={`someone who needs ${near.missingNeed} and can give ${near.missingGive}`}
                text={`🔁 I'm one person away from a help loop! Need ${near.missingNeed} help and good at ${near.missingGive}? Join me in 20 seconds:`}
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
              <InviteButton
                lookingFor={`someone who needs ${near.missingNeed} and can give ${near.missingGive}`}
                text={`🔁 I'm one person away from a help loop! Need ${near.missingNeed} help and good at ${near.missingGive}? Join me in 20 seconds:`}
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
              <InviteButton
                text={`🔁 I give ${me.give}, I need ${me.need}. Join the room and help me close a loop of three:`}
              />
            </>
          )}
        </article>
      )}

      <MyCard me={me} status={cardStatus} />
    </section>
  )
}
