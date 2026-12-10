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

export type Commit = Loop & { person_id: string }

export type Contact = { person_id: string; contact: string }
