# HUMAN API · Help loops

**Networking fails when I need you, but you don't need me.**

Each person picks one thing they can give and one thing they need. HUMAN API finds three-person loops:
A helps B, B helps C, C helps A. Everyone gives. Everyone gets.

Built for Supabase Builder Day Seoul, 10 December 2026.

## How it works

1. Scan the QR code on the room screen.
2. Pick one **give** and one **need**, add your name and a private contact.
3. Your dot appears on the room map in real time. When a loop of three forms, it lights up.
4. All three tap **I'm in**. Only then do contacts unlock, and only for those three people.

No loop yet? The app tells you exactly who is missing ("someone who needs Backend and can give Design"),
so you can invite that person with one tap.

## Screens

| Route | What |
|---|---|
| `#/join` | Three-step join: give, need, you |
| `#/me` | Your loop, consent status, unlocked contacts, shareable story card |
| `#/room` | Live map, QR, stats, what the room needs |
| `#/screen` | Projector version of the room |

## Stack

- React + Vite + TypeScript, no UI framework, hand-written CSS with light and dark themes
- Supabase: anonymous sign-in, Postgres, Row Level Security, Realtime
- Cloudflare Pages for hosting
- Web Audio for sounds (no audio files), branded QR rendered as SVG

## Privacy and safety

- Contacts live in their own table. RLS returns a contact only to its owner, or to loop-mates once all
  three have committed to that loop.
- A person can only commit for themselves, and only to a loop that really exists.
- One join per anonymous session. Sample people never loop with real people.
- The frontend only has the publishable key. No service-role key anywhere.

## Run locally

```bash
npm install
npm run dev
```

`.env` holds the public Supabase URL and publishable key.

## Database

Schema, policies and seed are in [`supabase/migrations`](supabase/migrations). In the Supabase dashboard:

- Authentication → Sign In / Providers → enable **anonymous sign-ins**
- Authentication → Rate Limits → raise anonymous sign-ins (venue Wi-Fi shares one IP)

## Deploy (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- Node version: 22 (from `.node-version`)
