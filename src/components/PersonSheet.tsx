import { useEffect, useRef, useState } from 'react'
import { like, unlike } from '../lib/actions'
import { makeCard, shareCardBlob } from '../lib/card'
import { RELATION_LABEL, relation } from '../lib/loops'
import { tap } from '../lib/sound'
import { SKILL_COLOR, type Like, type Loop, type Person } from '../lib/types'
import { SKILL_ICON } from './Join'
import { joinUrl } from './Qr'

type Props = {
  person: Person | null
  me: Person | null
  loops: Loop[]
  likes: Like[]
  onClose: () => void
  onChanged: () => void
}

export function Avatar({ p, size = 44 }: { p: Person; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: SKILL_COLOR[p.give], fontSize: size * 0.42 }}
      aria-hidden
    >
      {p.name.replace(/^Sample\s+/i, '').trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function LikeButton({
  me,
  p,
  likes,
  onChanged,
  compact,
}: {
  me: Person | null
  p: Person
  likes: Like[]
  onChanged: () => void
  compact?: boolean
}) {
  const count = likes.filter((l) => l.to_person === p.id).length
  const mine = !!me && likes.some((l) => l.from_person === me.id && l.to_person === p.id)
  // Optimistic: flip at once, the realtime refresh confirms.
  const [optimistic, setOptimistic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => setOptimistic(null), [mine])
  const on = optimistic ?? mine
  const shown = count + (optimistic === null ? 0 : optimistic && !mine ? 1 : !optimistic && mine ? -1 : 0)
  const disabled = !me || me.id === p.id || p.is_sample || busy

  return (
    <button
      type="button"
      className={`like${on ? ' is-on' : ''}${compact ? ' like-sm' : ''}`}
      aria-pressed={on}
      aria-label={`${on ? 'Remove like from' : 'Like'} ${p.name}, ${shown} likes`}
      disabled={disabled}
      title={!me ? 'Join to like people' : undefined}
      onClick={async (e) => {
        e.stopPropagation()
        if (!me) return
        setBusy(true)
        setOptimistic(!on)
        if (!on) {
          tap()
          navigator.vibrate?.(10)
        }
        try {
          await (on ? unlike(me.id, p.id) : like(me.id, p.id))
          onChanged()
        } catch {
          setOptimistic(null)
        } finally {
          setBusy(false)
        }
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.9 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.4 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z"
          fill={on ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="like-n">{shown}</span>
    </button>
  )
}

/** Tap anyone: their card, why they matter to you, like, share their card. */
export function PersonSheet({ person, me, loops, likes, onClose, onChanged }: Props) {
  const [src, setSrc] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!person) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    let url: string | null = null
    let live = true
    setSrc(null)
    setBlob(null)
    makeCard({
      name: person.name,
      give: person.give,
      need: person.need,
      giveIcon: SKILL_ICON[person.give],
      needIcon: SKILL_ICON[person.need],
      status: person.is_sample ? 'Sample person · not real' : 'Find them at the event',
      url: joinUrl(),
    }).then((b) => {
      if (!live) return
      url = URL.createObjectURL(b)
      setBlob(b)
      setSrc(url)
    })
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [person, onClose])

  if (!person) return null
  const rel = relation(me, person, loops)
  const label = RELATION_LABEL[rel]
  const hint =
    rel === 'helps-me'
      ? `${person.name.split(' ')[0]} gives ${person.give}, exactly what you need.`
      : rel === 'i-help'
        ? `${person.name.split(' ')[0]} needs ${person.need}, which you give.`
        : rel === 'swap'
          ? 'You need each other. Loops of three unlock contacts; a third person closes it.'
          : rel === 'loop'
            ? 'You are in a loop together. Open My loop to tap “I’m in”.'
            : null

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="person-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" aria-hidden />
        <div className="sheet-head">
          <div className="person-head">
            <Avatar p={person} size={48} />
            <div>
              <h2 id="person-title">{person.name}</h2>
              {label && <span className={`rel rel-${rel}`}>{label}</span>}
            </div>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="me-skills">
          <span className="tag give">
            {SKILL_ICON[person.give]} Gives {person.give}
          </span>
          <span className="tag get">
            {SKILL_ICON[person.need]} Needs {person.need}
          </span>
        </p>
        {hint && <p className="person-hint">{hint}</p>}

        <div className="card-frame sheet-card">
          {src ? <img src={src} alt={`${person.name}'s card`} /> : <div className="card-skel" aria-busy="true" />}
        </div>

        <div className="person-actions">
          <LikeButton me={me} p={person} likes={likes} onChanged={onChanged} />
          <button
            type="button"
            className="btn btn-primary"
            disabled={!blob}
            onClick={() => blob && shareCardBlob(blob, person)}
          >
            Share {person.name.split(' ')[0]}'s card
          </button>
        </div>
        {!me && <p className="fine center">Join the room to like people.</p>}
        <p className="fine center">Contacts stay private. They unlock only inside a loop.</p>
      </div>
    </div>
  )
}
