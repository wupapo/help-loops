import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Inbox } from './components/Inbox'
import { Intro } from './components/Intro'
import { Join } from './components/Join'
import { Logo } from './components/Logo'
import { MyLoop } from './components/MyLoop'
import { People } from './components/People'
import { PersonSheet } from './components/PersonSheet'
import { buildInbox, lastSeen } from './lib/inbox'
import type { Person } from './lib/types'
import { PreviewLoop } from './dev/PreviewLoop'
import { Room } from './components/Room'
import { inLoop, loopKey } from './lib/loops'
import { loopFound, setSoundOn, soundOn, unlockAudio } from './lib/sound'
import { useTheme } from './lib/theme'
import { useRoom } from './lib/useRoom'

type Route = 'join' | 'me' | 'room' | 'screen' | 'people' | 'inbox'
const ROUTES: Route[] = ['join', 'me', 'room', 'screen', 'people', 'inbox']

function readRoute(): Route | null {
  const h = window.location.hash.replace(/^#\/?/, '') as Route
  return ROUTES.includes(h) ? h : null
}

function go(r: Route) {
  window.location.hash = `/${r}`
}

export default function App() {
  const room = useRoom()
  const { theme, toggle: toggleTheme } = useTheme()
  const [sound, setSound] = useState(soundOn)
  // Intro once per browser session, never on the projector screen.
  const [intro, setIntro] = useState(
    () => readRoute() !== 'screen' && !sessionStorage.getItem('hapi-intro'),
  )
  const endIntro = useCallback(() => {
    sessionStorage.setItem('hapi-intro', '1')
    setIntro(false)
  }, [])
  const [hashRoute, setHashRoute] = useState<Route | null>(readRoute)
  useEffect(() => {
    const on = () => {
      setHashRoute(readRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const { me, people, loops, commits, likes, contacts, status, error, live, refresh } = room
  const [openId, setOpenId] = useState<string | null>(null)
  const openPerson = useCallback((p: Person) => setOpenId(p.id), [])
  const closePerson = useCallback(() => setOpenId(null), [])
  const opened = openId ? (people.find((p) => p.id === openId) ?? null) : null

  const inbox = useMemo(
    () => (me ? buildInbox(me, people, loops, commits, likes) : []),
    [me, people, loops, commits, likes],
  )
  const [seenTick, setSeenTick] = useState(0)
  const onSeen = useCallback(() => setSeenTick((t) => t + 1), [])
  const unread = useMemo(() => {
    void seenTick
    const seen = lastSeen()
    return inbox.filter((i) => i.at > seen).length
  }, [inbox, seenTick])
  // A new like or loop-mate check-in: soft buzz, title alert if the tab is hidden.
  const prevUnread = useRef(0)
  useEffect(() => {
    if (unread > prevUnread.current && prevUnread.current >= 0) {
      navigator.vibrate?.(30)
      if (document.hidden) document.title = `(${unread}) HUMAN API · Help loops`
    }
    prevUnread.current = unread
  }, [unread])
  const joined = !!me
  // Between a successful join and the refresh that brings my row back.
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (me) setPending(false)
  }, [me])

  // Default route: your loop if you joined, the join form if not.
  let route: Route = hashRoute ?? (joined ? 'me' : 'join')
  if (route === 'me' && !joined && !pending && status === 'ready') route = 'join'
  if (route === 'join' && joined) route = 'me'

  // Buzz the phone when a new loop with me appears.
  const myLoopKeys = useMemo(
    () => (me ? loops.filter((l) => inLoop(l, me.id)).map(loopKey) : []),
    [loops, me],
  )
  const known = useRef<Set<string> | null>(null)
  const [badge, setBadge] = useState(false)
  useEffect(() => {
    if (!me) return
    if (known.current === null) {
      known.current = new Set(myLoopKeys)
      return
    }
    const fresh = myLoopKeys.filter((k) => !known.current!.has(k))
    fresh.forEach((k) => known.current!.add(k))
    if (fresh.length) {
      navigator.vibrate?.([80, 60, 80])
      loopFound()
      if (document.hidden) document.title = '🔁 Your loop is here · HUMAN API'
      if (route !== 'me') setBadge(true)
    }
  }, [myLoopKeys, me, route])
  useEffect(() => {
    if (route === 'me') setBadge(false)
  }, [route])
  // Restore the tab title once the person looks at the tab again.
  useEffect(() => {
    const base = 'HUMAN API · Help loops'
    const on = () => {
      if (!document.hidden) document.title = base
    }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  const screen = route === 'screen'

  return (
    <div className={`app${screen ? ' is-screen' : ''}`} onPointerDown={unlockAudio}>
      {intro && <Intro onDone={endIntro} />}
      <PersonSheet person={opened} me={me} loops={loops} likes={likes} onClose={closePerson} onChanged={refresh} />
      <header className="topbar">
        <a className="brand" href="#/room" aria-label="HUMAN API, open the room">
          <Logo size={24} />
          HUMAN&nbsp;API
        </a>
        <div className="topbar-right">
          <span className={`live live-${live}`} title={live === 'live' ? 'Live updates on' : 'Reconnecting'}>
            <span className="live-dot" aria-hidden />
            {live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Reconnecting'}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setSoundOn(!sound)
              setSound(!sound)
            }}
            aria-label={sound ? 'Mute sounds' : 'Turn sounds on'}
            aria-pressed={sound}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
              {sound ? (
                <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="m16 9 5 6m0-6-5 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                <circle cx="12" cy="12" r="4.5" fill="currentColor" />
                <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>
      </header>

      <main className="main">
        {status === 'loading' && (
          <div className="state" aria-busy="true">
            <div className="spinner" aria-hidden />
            <p>Opening the room…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="state">
            <p className="state-title">Can't reach the room</p>
            <p className="fine">{error}</p>
            <button className="btn btn-secondary" onClick={refresh}>
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && (
          <>
            {error && (
              <p className="banner" role="status">
                Connection is shaky. Showing the last data we have.
              </p>
            )}
            {route === 'join' && (
              <Join
                peopleCount={people.filter((p) => !p.is_sample).length}
                people={people}
                onJoined={() => {
                  setPending(true)
                  refresh()
                  go('me')
                }}
              />
            )}
            {route === 'me' && me && (
              <MyLoop
                me={me}
                people={people}
                loops={loops}
                commits={commits}
                contacts={contacts}
                onChanged={refresh}
              />
            )}
            {route === 'me' && !me && (
              <div className="state">
                <div className="spinner" aria-hidden />
                <p>Finding your dot…</p>
              </div>
            )}
            {(route === 'room' || route === 'screen') && (
              <Room
                people={people}
                loops={loops}
                commits={commits}
                meId={me?.id ?? null}
                big={screen}
                onPick={openPerson}
              />
            )}
            {route === 'people' && (
              <People me={me} people={people} loops={loops} likes={likes} onOpen={openPerson} onChanged={refresh} />
            )}
            {import.meta.env.DEV && window.location.hash === '#/dev-loop' && <PreviewLoop />}
            {route === 'inbox' && <Inbox items={inbox} joined={joined} onOpen={openPerson} onSeen={onSeen} />}
          </>
        )}
      </main>

      {!screen && (
        <nav className="tabs tabs-4" aria-label="Main">
          <a href="#/room" className="tab" aria-current={route === 'room' ? 'page' : undefined}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="3.5" r="1.8" fill="currentColor" />
              <circle cx="19.4" cy="16.2" r="1.8" fill="currentColor" />
              <circle cx="4.6" cy="16.2" r="1.8" fill="currentColor" />
            </svg>
            <span>Room</span>
          </a>
          <a href="#/people" className="tab" aria-current={route === 'people' ? 'page' : undefined}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M2.5 19a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 13.6A6.5 6.5 0 0 1 21.5 19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>People</span>
          </a>
          <a href="#/inbox" className="tab" aria-current={route === 'inbox' ? 'page' : undefined}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9ZM10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            <span>Inbox</span>
            {unread > 0 && route !== 'inbox' && <span className="tab-count">{unread > 9 ? '9+' : unread}</span>}
          </a>
          <a
            href={joined ? '#/me' : '#/join'}
            className="tab"
            aria-current={route === 'me' || route === 'join' ? 'page' : undefined}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="8.6" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="8.5" cy="14.8" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="15.5" cy="14.8" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            <span>{joined ? 'My loop' : 'Join'}</span>
            {badge && <span className="tab-badge" aria-label="New loop" />}
          </a>
        </nav>
      )}
    </div>
  )
}
