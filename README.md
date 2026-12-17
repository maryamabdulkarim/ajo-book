# Ajo Book

A ledger for the ajo holder: who has paid, whose turn it is, and reminders, all in one place.
It never holds money, and members don't need to sign up.

Built from the Figma file **Ajo Book — Polished screens** (page "Ajo Book — matched to live app").

## Run it

```bash
npm install
npm run dev            # local dev server
npm run build          # production build in dist/
npm run build:preview  # one-file build in dist-preview/ (for sharing a preview)
```

## How it's put together

- React + TypeScript + Vite, `react-router-dom` with hash routes so it works on any static host.
- Records are kept on the phone in `localStorage` (`src/data/store.tsx`), so the app works offline.
- Design tokens (Market Ledger colours, Fraunces + Atkinson Hyperlegible) live in `src/index.css`.
  Rules from the design: text at least 18px, tap targets at least 56px (48px for text links),
  words beside every icon, colour never used alone.
- Screens are in `src/screens/`, named after their Figma frames.

## Built so far

| Figma frame | Route |
| --- | --- |
| 01 Welcome | `#/` |
| 02 Sign in | `#/sign-in` |
| 02b Enter code | `#/sign-in/code` |
| 03 Your groups / 03b No groups yet | `#/groups` |
| 31 Add to home screen | sheet on `#/groups` after sign in |
| 04 Group (collection day), 08 Marked paid, 39 filters | `#/groups/:id` |

Everything else shows a "Coming soon" screen for now.

## Not done yet

- **Sign in has no backend yet.** Any 6-digit code is accepted and records stay on the phone.
  A sign-in service (for example Supabase email codes) still needs to be chosen.
- Icons use `lucide-react` as close stand-ins for the Figma icon set.
