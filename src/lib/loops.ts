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
