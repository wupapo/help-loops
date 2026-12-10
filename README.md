<a href="https://humanapi.pages.dev"><img src="docs/banner.png" width="100%" alt="HUMAN API. Everyone gives. Everyone gets. Pick one thing you give and one thing you need. We find your loop of three. Try it live at humanapi.pages.dev" /></a>

<p align="center">
  <a href="https://humanapi.pages.dev"><b>▶ Try it live</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#privacy-and-safety"><b>Privacy</b></a> ·
  <a href="#run-locally"><b>Run it yourself</b></a>
</p>

> **Networking fails when I need you, but you don't need me.**
> HUMAN API fixes that with loops of three: A helps B, B helps C, C helps A. Nobody waits for a favour back.

## How it works

<p align="center"><img src="docs/how-it-works.svg" width="100%" alt="Mina gives Design to Joon, Joon gives Backend to Lee, Lee gives Marketing to Mina." /></p>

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
| `#/room` | Live map (tap a dot to open that person), QR, stats, Wanted board |
| `#/people` | Directory: search, filter by skill, sort by fit, most liked or newest |
| `#/inbox` | Likes, mutual likes, loops, check-ins, unlocks |
| `#/screen` | Projector version of the room |

## What makes it different

- **Loops, not swaps.** Most networking only works when two people need each other. Loops of three
  make far more matches possible from the same room.
- **Consent first.** Contacts unlock only when all three tap "I'm in", enforced in the database, not the UI.
- **Live room.** Dots, loops and unlocks appear on every screen in real time, with a projector view.
- **Built to spread.** Branded QR, a "who is missing" invite, and a story-sized share card for you or anyone you tap.
- **People and likes.** Browse everyone, sorted by who fits you. Likes are public votes; mutual likes get a 💚.
- **Inbox.** Likes, new loops, loop-mates tapping "I'm in", unlocked contacts, with an unread badge.
- **Wanted board.** The room shows exactly which profile would close the most loops right now.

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

Live at **https://humanapi.pages.dev**.

```bash
npx wrangler login
npm run deploy
```

Or connect the GitHub repo in the Cloudflare dashboard with build command `npm run build`,
output directory `dist`, Node 22 (from `.node-version`).
