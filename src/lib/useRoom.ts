import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Commit, Contact, Like, Loop, Person } from './types'

export type Live = 'connecting' | 'live' | 'offline'

export type RoomState = {
  status: 'loading' | 'ready' | 'error'
  error: string | null
  live: Live
  people: Person[]
  loops: Loop[]
  commits: Commit[]
  likes: Like[]
  contacts: Map<string, string>
  session: Session | null
  me: Person | null
  refresh: () => void
}

const POLL_LIVE_MS = 45_000
const POLL_OFFLINE_MS = 5_000

export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return { session, ready }
}

export function useRoom(): RoomState {
  const { session, ready: sessionReady } = useSession()
  const [status, setStatus] = useState<RoomState['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState<Live>('connecting')
  const [people, setPeople] = useState<Person[]>([])
  const [loops, setLoops] = useState<Loop[]>([])
  const [commits, setCommits] = useState<Commit[]>([])
  const [likes, setLikes] = useState<Like[]>([])
  const [contacts, setContacts] = useState<Map<string, string>>(new Map())

  const seq = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const userId = session?.user.id ?? null

  const load = useCallback(async () => {
    const mine = ++seq.current
    try {
      const [p, l, c, k, lk] = await Promise.all([
        supabase.from('people').select('*').order('created_at', { ascending: true }),
        supabase.from('loops').select('a,b,c'),
        supabase.from('loop_commits').select('a,b,c,person_id,created_at'),
        userId
          ? supabase.from('contacts').select('person_id,contact')
          : Promise.resolve({ data: [] as Contact[], error: null }),
        supabase.from('likes').select('from_person,to_person,created_at'),
      ])
      if (mine !== seq.current) return // a newer load won
      const err = p.error ?? l.error ?? c.error ?? k.error ?? lk.error
      if (err) throw err
      setPeople((p.data ?? []) as Person[])
      setLoops((l.data ?? []) as Loop[])
      setCommits((c.data ?? []) as Commit[])
      setLikes((lk.data ?? []) as Like[])
      setContacts(new Map(((k.data ?? []) as Contact[]).map((x) => [x.person_id, x.contact])))
      setError(null)
      setStatus('ready')
    } catch (e) {
      if (mine !== seq.current) return
      setError(e instanceof Error ? e.message : 'Could not load the room')
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [userId])

  // Coalesce bursts of realtime events into one load. The random delay spreads
  // hundreds of phones over a second instead of all hitting the database at once.
  const refresh = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(load, 250 + Math.random() * 750)
  }, [load])

  useEffect(() => {
    if (!sessionReady) return
    load()
  }, [sessionReady, load])

  // Realtime, with refresh on (re)connect.
  useEffect(() => {
    let stale = false
    // Unique topic per mount: StrictMode and HMR remount, and a reused topic stays closed.
    const ch = supabase
      .channel(`room-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'people' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'loop_commits' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, refresh)
      .subscribe((s) => {
        if (stale) return
        if (s === 'SUBSCRIBED') {
          setLive('live')
          refresh()
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') {
          setLive('offline')
        }
      })
    return () => {
      stale = true
      supabase.removeChannel(ch)
    }
  }, [refresh])

  // Safety net: poll, faster when realtime is down. Refresh on wake and on network return.
  useEffect(() => {
    const id = window.setInterval(load, live === 'live' ? POLL_LIVE_MS : POLL_OFFLINE_MS)
    const onWake = () => document.visibilityState === 'visible' && refresh()
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onWake)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onWake)
    }
  }, [live, load, refresh])

  const me = userId ? (people.find((p) => p.user_id === userId) ?? null) : null

  return {
    status: sessionReady ? status : 'loading',
    error,
    live,
    people,
    loops,
    commits,
    likes,
    contacts,
    session,
    me,
    refresh,
  }
}
