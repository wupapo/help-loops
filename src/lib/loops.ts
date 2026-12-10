import type { Commit, Loop, Person } from './types'

export const loopKey = (l: Loop) => `${l.a}:${l.b}:${l.c}`

export const loopIds = (l: Loop) => [l.a, l.b, l.c] as const

export const inLoop = (l: Loop, id: string) => l.a === id || l.b === id || l.c === id

/** Who `id` helps, and who helps `id`, inside a loop. */
export function roles(l: Loop, id: string) {
  const ids = loopIds(l)
  const i = ids.indexOf(id)
  return { helps: ids[(i + 1) % 3], helpedBy: ids[(i + 2) % 3] }
}

export function commitsFor(l: Loop, commits: Commit[]) {
  return commits.filter((c) => c.a === l.a && c.b === l.b && c.c === l.c)
}

export function committedIds(l: Loop, commits: Commit[]) {
  return new Set(commitsFor(l, commits).map((c) => c.person_id))
}

/** Edges for drawing: giver -> receiver */
export function loopEdges(l: Loop): [string, string][] {
  return [
    [l.a, l.b],
    [l.b, l.c],
    [l.c, l.a],
  ]
}

export type Near =
  | { kind: 'swap'; other: Person }
  | { kind: 'chain'; helps: Person; missingNeed: string; missingGive: string }
  | { kind: 'helped'; helper: Person; missingNeed: string; missingGive: string }
  | { kind: 'none' }

/**
 * What to show when `me` has no loop yet.
 * Only matches people of the same kind (real with real, sample with sample).
 */
export function nearMiss(me: Person, people: Person[]): Near {
  const peers = people.filter((p) => p.id !== me.id && p.is_sample === me.is_sample)

  // Chain: I help B. Missing C who needs B.give and gives me.need.
  const iHelp = peers.filter((p) => p.need === me.give)
  if (iHelp.length) {
    const b = iHelp.find((p) => p.give !== me.need) ?? iHelp[0]
    if (b.give !== me.need) {
      return { kind: 'chain', helps: b, missingNeed: b.give, missingGive: me.need }
    }
  }

  // Direct swap: we can help each other, but loops need three.
  const swap = peers.find((p) => p.need === me.give && p.give === me.need)
  if (swap) return { kind: 'swap', other: swap }

  // Someone helps me. Missing someone who needs me.give and gives helper.need.
  const helper = peers.find((p) => p.give === me.need && p.need !== me.give)
  if (helper) {
    return { kind: 'helped', helper, missingNeed: me.give, missingGive: helper.need }
  }

  return { kind: 'none' }
}

export type Wanted = { need: string; give: string; closes: number }

/**
 * Profiles that would close a loop right now. For every chain A helps B with no C yet,
 * the missing C needs B.give and gives A.need. Ranked by how many loops one such person closes.
 */
export function wantedProfiles(people: Person[], limit = 4): Wanted[] {
  const real = people.filter((p) => !p.is_sample)
  const has = (need: string, give: string) => real.some((p) => p.need === need && p.give === give)
  const tally = new Map<string, number>()
  for (const a of real)
    for (const b of real) {
      if (a.id === b.id || b.need !== a.give) continue
      if (b.give === a.need) continue // C would need and give the same skill: not allowed
      if (has(b.give, a.need)) continue // already closable
      const k = `${b.give}|${a.need}`
      tally.set(k, (tally.get(k) ?? 0) + 1)
    }
  return [...tally.entries()]
    .map(([k, closes]) => {
      const [need, give] = k.split('|')
      return { need, give, closes }
    })
    .sort((x, y) => y.closes - x.closes)
    .slice(0, limit)
}

export type Relation = 'self' | 'loop' | 'swap' | 'helps-me' | 'i-help' | 'none'

/** How another person relates to me. */
export function relation(me: Person | null, p: Person, loops: Loop[]): Relation {
  if (!me) return 'none'
  if (me.id === p.id) return 'self'
  if (loops.some((l) => inLoop(l, me.id) && inLoop(l, p.id))) return 'loop'
  const helpsMe = p.give === me.need
  const iHelp = p.need === me.give
  if (helpsMe && iHelp) return 'swap'
  if (helpsMe) return 'helps-me'
  if (iHelp) return 'i-help'
  return 'none'
}

export const RELATION_LABEL: Record<Relation, string | null> = {
  self: 'You',
  loop: 'In your loop',
  swap: 'You can swap',
  'helps-me': 'Can help you',
  'i-help': 'You can help',
  none: null,
}
