import { useEffect, useRef, useState } from 'react'
import { joinRoom } from '../lib/actions'
import { tap } from '../lib/sound'
import { SKILLS, type Person, type Skill } from '../lib/types'

type Props = { onJoined: () => void; peopleCount: number; people: Person[] }

export const SKILL_ICON: Record<Skill, string> = {
  Design: '🎨',
  Frontend: '🖥️',
  Backend: '🗄️',
  AI: '🤖',
  Marketing: '📣',
  Pitching: '🎤',
  'User testing': '🧪',
  Korean: '🇰🇷',
}

const STEPS = ['Give', 'Need', 'You'] as const

function SkillGrid({
  value,
  blocked,
  kind,
  onPick,
  counts,
}: {
  value: Skill | null
  blocked?: Skill | null
  kind: 'give' | 'need'
  onPick: (s: Skill) => void
  /** Live counts: for give, how many need it; for need, how many give it. */
  counts: Map<Skill, number>
}) {
  const top = Math.max(0, ...counts.values())
  return (
    <div className={`tiles tiles-${kind}`} role="radiogroup">
      {SKILLS.map((s) => {
        const off = s === blocked
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            disabled={off}
            className="tile"
            onClick={() => onPick(s)}
          >
            <span className="tile-icon" aria-hidden>
              {SKILL_ICON[s]}
            </span>
            <span className="tile-label">{s}</span>
            {off ? (
              <span className="tile-note">You give this</span>
            ) : (counts.get(s) ?? 0) > 0 ? (
              <span className={`tile-count${top >= 2 && counts.get(s) === top ? ' is-top' : ''}`}>
                {counts.get(s)} {kind === 'give' ? 'need' : 'give'}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function Join({ onJoined, peopleCount, people }: Props) {
  const real = people.filter((p) => !p.is_sample)
  const needCounts = new Map<Skill, number>()
  const giveCounts = new Map<Skill, number>()
  real.forEach((p) => {
    needCounts.set(p.need, (needCounts.get(p.need) ?? 0) + 1)
    giveCounts.set(p.give, (giveCounts.get(p.give) ?? 0) + 1)
  })
  const [step, setStep] = useState(0)
  const [give, setGive] = useState<Skill | null>(null)
  const [need, setNeed] = useState<Skill | null>(null)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (step === 2) window.setTimeout(() => nameRef.current?.focus(), 350)
  }, [step])

  const missing = !name.trim() ? 'Add your name' : contact.trim().length < 3 ? 'Add a contact' : null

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

  const pick = (fn: (s: Skill) => void, next: number) => (s: Skill) => {
    fn(s)
    tap()
    navigator.vibrate?.(8)
    window.setTimeout(() => setStep(next), 260)
  }

  return (
    <form className="join" onSubmit={submit} noValidate>
      {step === 0 && (
        <header className="hero">
          <h1>
            Everyone gives.
            <br />
            <span className="grad">Everyone gets.</span>
          </h1>
          <p className="lede">
            Pick one thing you can give and one thing you need. We find a{' '}
            <strong>loop of three</strong>: you help someone, they help a third person, and that
            person helps you.
          </p>
          <img
            className="how-img"
            src="/how-it-works.svg"
            width={720}
            height={456}
            alt="Mina gives Design to Joon, Joon gives Backend to Lee, Lee gives Marketing to Mina. Everyone gives, everyone gets."
          />
          {peopleCount > 0 && (
            <p className="room-pill">
              <span className="live-dot" aria-hidden /> {peopleCount}{' '}
              {peopleCount === 1 ? 'person is' : 'people are'} in the room
            </p>
          )}
        </header>
      )}

      <div className="stepper" aria-label={`Step ${step + 1} of 3`}>
        {step > 0 && (
          <button type="button" className="back" onClick={() => setStep(step - 1)} aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
              <span className="bar" />
              <span className="step-name">{s}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="step-body" key={step}>
        {step === 0 && (
          <>
            <h2 className="q">
              What can you <span className="give-word">give</span>?
            </h2>
            <p className="q-sub">
              Something you could help with in 15 minutes today.
              {real.length > 0 && ' Numbers show who in the room needs it.'}
            </p>
            <SkillGrid kind="give" counts={needCounts} value={give} onPick={pick((s) => {
              setGive(s)
              if (need === s) setNeed(null)
            }, 1)} />
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="q">
              What do you <span className="need-word">need</span>?
            </h2>
            <p className="q-sub">
              The one thing that would move your project forward.
              {real.length > 0 && ' Numbers show who in the room gives it.'}
            </p>
            <SkillGrid kind="need" counts={giveCounts} value={need} blocked={give} onPick={pick(setNeed, 2)} />
          </>
        )}

        {step === 2 && give && need && (
          <>
            <div className="summary">
              <button type="button" className="summary-item give" onClick={() => setStep(0)}>
                <span className="summary-k">You give</span>
                <span className="summary-v">
                  {SKILL_ICON[give]} {give}
                </span>
              </button>
              <span className="summary-arrow" aria-hidden>
                ⇄
              </span>
              <button type="button" className="summary-item need" onClick={() => setStep(1)}>
                <span className="summary-k">You need</span>
                <span className="summary-v">
                  {SKILL_ICON[need]} {need}
                </span>
              </button>
            </div>

            <label className="field">
              <span className="field-label">Your name</span>
              <input
                ref={nameRef}
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                autoComplete="given-name"
                placeholder="e.g. Minji"
                enterKeyHint="next"
              />
            </label>

            <label className="field">
              <span className="field-label">How should your loop reach you?</span>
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
                <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
                  <path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" />
                </svg>
                Private. Shown only to your two loop-mates, after all three of you tap “I'm in”.
              </span>
            </label>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary btn-block btn-lg" disabled={!!missing || busy}>
              {busy ? (
                <>
                  <span className="spinner spinner-sm" aria-hidden /> Joining…
                </>
              ) : (
                (missing ?? 'Put me on the map')
              )}
            </button>
            <p className="fine center">One join per phone. No account, no password.</p>
          </>
        )}
      </div>
    </form>
  )
}
