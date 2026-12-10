import { useEffect, useMemo, useRef, useState } from 'react'
import { Join } from './components/Join'
import { MyLoop } from './components/MyLoop'
import { Room } from './components/Room'
import { inLoop, loopKey } from './lib/loops'
import { useRoom } from './lib/useRoom'

type Route = 'join' | 'me' | 'room' | 'screen'

function readRoute(): Route | null {
  const h = window.location.hash.replace(/^#\/?/, '')
  return h === 'room' || h === 'me' || h === 'screen' || h === 'join' ? h : null
}

function go(r: Route) {
  window.location.hash = `/${r}`
}

export default function App() {
  const room = useRoom()
  const [hashRoute, setHashRoute] = useState<Route | null>(readRoute)
  useEffect(() => {
    const on = () => {
      setHashRoute(readRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const { me, people, loops, commits, contacts, status, error, live, refresh } = room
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
      if (route !== 'me') setBadge(true)
    }
  }, [myLoopKeys, me, route])
  useEffect(() => {
    if (route === 'me') setBadge(false)
  }, [route])

  const screen = route === 'screen'

  return (
    <div className={`app${screen ? ' is-screen' : ''}`}>
      <header className="topbar">
        <a className="brand" href="#/room" aria-label="HUMAN API, open the room">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 3 21 19H3Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="12" cy="3.5" r="2" fill="currentColor" />
            <circle cx="20.5" cy="19" r="2" fill="currentColor" />
            <circle cx="3.5" cy="19" r="2" fill="currentColor" />
          </svg>
          HUMAN&nbsp;API
        </a>
        <span className={`live live-${live}`} title={live === 'live' ? 'Live updates on' : 'Reconnecting'}>
          <span className="live-dot" aria-hidden />
          {live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Reconnecting'}
        </span>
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
              />
            )}
          </>
        )}
      </main>

      {!screen && (
        <nav className="tabs" aria-label="Main">
          <a href="#/room" className="tab" aria-current={route === 'room' ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="3.5" r="1.8" fill="currentColor" />
              <circle cx="19.4" cy="16.2" r="1.8" fill="currentColor" />
              <circle cx="4.6" cy="16.2" r="1.8" fill="currentColor" />
            </svg>
            Room
          </a>
          <a
            href={joined ? '#/me' : '#/join'}
            className="tab"
            aria-current={route === 'me' || route === 'join' ? 'page' : undefined}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
              <path d="M12 4 20 18H4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            {joined ? 'My loop' : 'Join'}
            {badge && <span className="tab-badge" aria-label="New loop" />}
          </a>
        </nav>
      )}
    </div>
  )
}
