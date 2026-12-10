import { useState } from 'react'
import { joinRoom } from '../lib/actions'
import { SKILLS, type Skill } from '../lib/types'

type Props = { onJoined: () => void; peopleCount: number }

function ChipGroup({
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  label: string
  hint: string
  value: Skill | null
  disabled?: Skill | null
  onChange: (s: Skill) => void
}) {
  const id = label.replace(/\W+/g, '-').toLowerCase()
  return (
    <fieldset className="field">
      <legend id={id} className="field-label">
        {label}
      </legend>
      <p className="field-hint">{hint}</p>
      <div className="chips" role="radiogroup" aria-labelledby={id}>
        {SKILLS.map((s) => {
          const off = s === disabled
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={value === s}
              disabled={off}
              className="chip"
              onClick={() => onChange(s)}
              title={off ? 'Pick something different from what you give' : undefined}
            >
              {s}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function Join({ onJoined, peopleCount }: Props) {
  const [name, setName] = useState('')
  const [give, setGive] = useState<Skill | null>(null)
  const [need, setNeed] = useState<Skill | null>(null)
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const missing = !name.trim()
    ? 'Add your name'
    : !give
      ? 'Pick what you can give'
      : !need
        ? 'Pick what you need'
        : contact.trim().length < 3
          ? 'Add a contact'
          : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (missing || !give || !need || busy) return
    setBusy(true)
    setError(null)
    try {
      await joinRoom({ name, give, need, contact })
      onJoined()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join. Try again.')
      setBusy(false)
    }
  }

  return (
    <form className="join" onSubmit={submit} noValidate>
      <header className="hero">
        <p className="eyebrow">Supabase Builder Day · Seoul</p>
        <h1>
          Everyone gives.
          <br />
          <span className="accent">Everyone gets.</span>
        </h1>
        <p className="lede">
          Networking fails when I need you but you don't need me. Pick one thing you can give and
          one thing you need. We find a <strong>loop of three</strong> where each person helps the
          next.
        </p>
        <ol className="how" aria-label="How it works">
          <li>
            <span className="how-n">1</span> Pick a give and a need
          </li>
          <li>
            <span className="how-n">2</span> Watch your loop appear
          </li>
          <li>
            <span className="how-n">3</span> All three tap “I'm in”, contacts unlock
          </li>
        </ol>
        {peopleCount > 0 && (
          <p className="room-pill">
            <span className="live-dot" aria-hidden /> {peopleCount} {peopleCount === 1 ? 'person' : 'people'} in the room
          </p>
        )}
      </header>

      <label className="field">
        <span className="field-label">Your name</span>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
          placeholder="Minji"
          enterKeyHint="next"
        />
      </label>

      <ChipGroup
        label="I can give"
        hint="One thing you could help with in 15 minutes."
        value={give}
        onChange={(s) => {
          setGive(s)
          if (need === s) setNeed(null)
        }}
      />

      <ChipGroup
        label="I need"
        hint="One thing that would move your project today."
        value={need}
        disabled={give}
        onChange={setNeed}
      />

      <label className="field">
        <span className="field-label">How to reach you</span>
        <input
          className="input"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          maxLength={100}
          placeholder="Instagram, KakaoTalk ID, email…"
          autoComplete="off"
          enterKeyHint="done"
        />
        <span className="field-hint lock">
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
            <path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" />
          </svg>
          Private. Only your two loop-mates see it, and only after all three of you tap “I'm in”.
        </span>
      </label>

      <div className="submit-bar">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" disabled={!!missing || busy}>
          {busy ? 'Joining…' : (missing ?? 'Join the room')}
        </button>
        <p className="fine">One join per phone. No account, no password.</p>
      </div>
    </form>
  )
}
