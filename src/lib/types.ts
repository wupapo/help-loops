export const SKILLS = [
  'Design',
  'Frontend',
  'Backend',
  'AI',
  'Marketing',
  'Pitching',
  'User testing',
  'Korean',
] as const

export type Skill = (typeof SKILLS)[number]

export type Person = {
  id: string
  user_id: string | null
  name: string
  give: Skill
  need: Skill
  is_sample: boolean
  created_at: string
}

/** a helps b, b helps c, c helps a */
export type Loop = { a: string; b: string; c: string }

export type Commit = Loop & { person_id: string; created_at?: string }

export type Like = { from_person: string; to_person: string; created_at: string }

export type Contact = { person_id: string; contact: string }

/** One colour per skill, so the room map shows who gives what at a glance. */
export const SKILL_COLOR: Record<Skill, string> = {
  Design: '#ec4899',
  Frontend: '#3b82f6',
  Backend: '#6366f1',
  AI: '#8b5cf6',
  Marketing: '#f59e0b',
  Pitching: '#ef4444',
  'User testing': '#14b8a6',
  Korean: '#22c55e',
}
