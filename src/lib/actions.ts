import { supabase } from './supabase'
import type { Loop, Person, Skill } from './types'

function friendly(e: { message?: string; code?: string; status?: number } | null): string {
  if (!e) return 'Something went wrong. Try again.'
  const m = e.message ?? ''
  if (e.status === 429 || /rate limit/i.test(m)) {
    return 'Too many people joining from this Wi-Fi right now. Wait a few seconds and tap again.'
  }
  if (/anonymous sign-ins are disabled/i.test(m)) {
    return 'Joining is switched off on the server. Ask the organizer.'
  }
  if (/fetch|network/i.test(m)) return 'No connection. Check your Wi-Fi and tap again.'
  if (e.code === '23505') return 'You already joined from this phone.'
  return m || 'Something went wrong. Try again.'
}

/** Sign in anonymously only at Join time, and reuse a saved session. */
async function ensureSession() {
  const { data } = await supabase.auth.getSession()
  if (data.session) return data.session
  const res = await supabase.auth.signInAnonymously()
  if (res.error) throw new Error(friendly(res.error))
  return res.data.session
}

export async function joinRoom(input: {
  name: string
  give: Skill
  need: Skill
  contact: string
}): Promise<Person> {
  const args = {
    p_name: input.name.trim(),
    p_give: input.give,
    p_need: input.need,
    p_contact: input.contact.trim(),
  }
  await ensureSession()
  let { data, error } = await supabase.rpc('join_room', args)
  // Saved session whose user no longer exists (room was reset): start fresh once.
  if (error && (error.code === '23503' || /jwt|sub claim|user.*not.*exist/i.test(error.message))) {
    await supabase.auth.signOut({ scope: 'local' })
    await ensureSession()
    ;({ data, error } = await supabase.rpc('join_room', args))
  }
  if (error) throw new Error(friendly(error))
  return data as Person
}

export async function commitToLoop(loop: Loop, personId: string) {
  const { error } = await supabase
    .from('loop_commits')
    .insert({ a: loop.a, b: loop.b, c: loop.c, person_id: personId })
  // Double tap is fine: already in.
  if (error && error.code !== '23505') throw new Error(friendly(error))
}

export async function like(from: string, to: string) {
  const { error } = await supabase.from('likes').insert({ from_person: from, to_person: to })
  if (error && error.code !== '23505') throw new Error(friendly(error))
}

export async function unlike(from: string, to: string) {
  const { error } = await supabase.from('likes').delete().match({ from_person: from, to_person: to })
  if (error) throw new Error(friendly(error))
}
