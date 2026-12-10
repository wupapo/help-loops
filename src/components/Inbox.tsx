import { useEffect, useState } from 'react'
import { lastSeen, markSeen, timeAgo, type InboxItem } from '../lib/inbox'
import type { Person } from '../lib/types'
import { Avatar } from './PersonSheet'

const ICON: Record<InboxItem['kind'], string> = {
  like: '❤️',
  mutual: '💚',
  loop: '🔁',
  in: '✅',
  unlocked: '🔓',
}

type Props = {
  items: InboxItem[]
  joined: boolean
  onOpen: (p: Person) => void
  onSeen: () => void
}

export function Inbox({ items, joined, onOpen, onSeen }: Props) {
  // Remember what was unread when the page opened, then mark everything seen.
  const [seenAt] = useState(lastSeen)
  useEffect(() => {
    markSeen()
    onSeen()
  }, [items.length, onSeen])

  return (
    <section className="inbox">
      <header className="page-head">
        <p className="eyebrow">Activity</p>
        <h1>Inbox</h1>
      </header>

      {!joined ? (
        <div className="card empty">
          <p className="near-title">Join to get updates</p>
          <p className="fine">Likes, new loops and unlocked contacts show up here.</p>
          <a className="btn btn-primary" href="#/join">
            Join the room
          </a>
        </div>
      ) : items.length === 0 ? (
        <div className="card empty">
          <p className="near-title">Nothing yet</p>
          <p className="fine">
            When someone likes you or your loop appears, you'll see it here. Like people on the People tab
            to get things moving.
          </p>
          <a className="btn btn-secondary" href="#/people">
            Browse people
          </a>
        </div>
      ) : (
        <ul className="ilist">
          {items.map((it) => {
            const unread = it.at > seenAt
            const target = it.kind === 'like' || it.kind === 'mutual' ? it.who[0] : null
            const body = (
              <>
                <span className="i-icon" aria-hidden>
                  {it.who[0] ? <Avatar p={it.who[0]} size={40} /> : null}
                  <span className="i-badge">{ICON[it.kind]}</span>
                </span>
                <span className="i-text">{it.text}</span>
                <span className="i-time">{timeAgo(it.at)}</span>
              </>
            )
            return (
              <li key={it.id} className={`irow${unread ? ' is-unread' : ''} i-${it.kind}`}>
                {target ? (
                  <button type="button" className="irow-hit" onClick={() => onOpen(target)}>
                    {body}
                  </button>
                ) : (
                  <a className="irow-hit" href="#/me">
                    {body}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
