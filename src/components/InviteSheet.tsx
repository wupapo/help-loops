import { useEffect, useRef, useState } from 'react'
import { tap } from '../lib/sound'
import { Qr, joinUrl } from './Qr'

type Props = {
  open: boolean
  onClose: () => void
  /** Who we are looking for, e.g. "someone who needs Design and can give Marketing". */
  lookingFor?: string | null
  /** The message that goes with the link. */
  message: string
}

/**
 * Invite sheet: QR for the person next to you, native share for everyone else,
 * copy link as a backup. Never claims "copied" when the user just closed the share sheet.
 */
export function InviteSheet({ open, onClose, lookingFor, message }: Props) {
  const url = joinUrl()
  const [copied, setCopied] = useState<'link' | 'message' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    setCopied(null)
    setError(null)
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  async function copy(what: 'link' | 'message') {
    try {
      await navigator.clipboard.writeText(what === 'link' ? url : `${message} ${url}`)
      setCopied(what)
      tap()
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setError('Copy is blocked in this browser. Long-press the link to copy it.')
    }
  }

  async function share() {
    if (!navigator.share) return copy('message')
    try {
      await navigator.share({ title: 'HUMAN API · Find your help loop', text: message, url })
    } catch (e) {
      // AbortError = the user closed the share sheet. Stay quiet.
      if (e instanceof Error && e.name !== 'AbortError') setError('Could not open sharing. Copy the link instead.')
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grab" aria-hidden />
        <div className="sheet-head">
          <h2 id="invite-title">Invite someone</h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {lookingFor && (
          <p className="sheet-target">
            <span className="sheet-target-k">You're looking for</span>
            {lookingFor}
          </p>
        )}

        <div className="sheet-qr">
          <Qr url={url} size={196} />
          <p className="fine center">Next to you? Let them scan this.</p>
        </div>

        <div className="sheet-actions">
          <button type="button" className="btn btn-primary btn-block btn-lg" onClick={share}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Send the invite
          </button>
          <div className="link-row">
            <span className="link-url">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy('link')}>
              {copied === 'link' ? 'Copied ✓' : 'Copy link'}
            </button>
          </div>
          <div className="msg-preview">
            <p className="msg-k">Message that goes with it</p>
            <p className="msg-v">
              {message} <span className="msg-url">{url.replace(/\/$/, '')}</span>
            </p>
            <button type="button" className="text-btn" onClick={() => copy('message')}>
              {copied === 'message' ? 'Copied ✓' : 'Copy message'}
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
