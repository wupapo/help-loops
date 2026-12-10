import { committedIds, commitsFor, inLoop, loopKey } from './loops'
import type { Commit, Like, Loop, Person } from './types'

export type InboxItem = {
  id: string
  kind: 'like' | 'mutual' | 'loop' | 'in' | 'unlocked'
  at: string
  who: Person[]
  text: string
}

const SEEN_KEY = 'hapi-inbox-seen'

export function lastSeen() {
  return localStorage.getItem(SEEN_KEY) ?? ''
}
export function markSeen() {
  localStorage.setItem(SEEN_KEY, new Date().toISOString())
}

const first = (p?: Person) => (p?.name ?? 'Someone').trim().split(/\s+/)[0]
const latest = (...ts: (string | undefined)[]) => ts.filter(Boolean).sort().at(-1) ?? ''

/** Everything that happened to me, newest first. Derived from data everyone already has. */
export function buildInbox(me: Person, people: Person[], loops: Loop[], commits: Commit[], likes: Like[]): InboxItem[] {
  const byId = new Map(people.map((p) => [p.id, p]))
  const items: InboxItem[] = []
  const iLike = new Set(likes.filter((l) => l.from_person === me.id).map((l) => l.to_person))

  for (const l of likes) {
    if (l.to_person !== me.id) continue
    const who = byId.get(l.from_person)
    if (!who) continue
    const both = iLike.has(who.id)
    items.push({
      id: `like:${who.id}`,
      kind: both ? 'mutual' : 'like',
      at: l.created_at,
      who: [who],
      text: both
        ? `You and ${first(who)} like each other. Go say hi.`
        : `${first(who)} liked you. Like back to make it mutual.`,
    })
  }

  for (const l of loops) {
    if (!inLoop(l, me.id)) continue
    const mates = [l.a, l.b, l.c].filter((id) => id !== me.id).map((id) => byId.get(id)).filter(Boolean) as Person[]
    if (mates.length < 2) continue
    const k = loopKey(l)
    items.push({
      id: `loop:${k}`,
      kind: 'loop',
      at: latest(...[l.a, l.b, l.c].map((id) => byId.get(id)?.created_at)),
      who: mates,
      text: `New loop with ${first(mates[0])} and ${first(mates[1])}. Tap “I'm in” to start.`,
    })
    const cs = commitsFor(l, commits)
    for (const c of cs) {
      if (c.person_id === me.id) continue
      items.push({
        id: `in:${k}:${c.person_id}`,
        kind: 'in',
        at: c.created_at ?? '',
        who: [byId.get(c.person_id)].filter(Boolean) as Person[],
        text: `${first(byId.get(c.person_id))} tapped “I'm in”.`,
      })
    }
    if (committedIds(l, commits).size === 3) {
      items.push({
        id: `done:${k}`,
        kind: 'unlocked',
        at: latest(...cs.map((c) => c.created_at)),
        who: mates,
        text: `Loop complete. ${first(mates[0])} and ${first(mates[1])}'s contacts are unlocked.`,
      })
    }
  }

  return items.filter((i) => i.at).sort((a, b) => b.at.localeCompare(a.at))
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  return `${Math.floor(s / 86400)}d`
}
