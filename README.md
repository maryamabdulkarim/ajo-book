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
- With a server set up (`.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`), holders sign in with
  an emailed 6-digit code and records sync to Supabase (`src/data/backend.ts`, `sync.ts`, `useSync.ts`).
  Changes queue on the phone and send when there's signal. The newest save of a group wins; change
  history is only ever added to. Without those values the app runs on the phone only, as before.
- Database: `supabase/migrations/` (run in order in the Supabase SQL editor). Tests for the privacy
  rules, sync and members' link run the real SQL in PGlite: `npm test`.
- Members' link (`#/g/<code>`) is served by the database functions `link_group` and `link_status`.
  Whole-list links open straight away; own-status links check the last 4 phone digits on the server,
  5 wrong tries per 15 minutes.
- Admin area (`#/admin`) signs in separately from the holder app. Admins are rows in `public.admins`
  (role `owner` or `support`) and only ever see counts and holder accounts.
- Design tokens (Market Ledger colours, Fraunces + Atkinson Hyperlegible) live in `src/index.css`.
  Rules from the design: text at least 18px, tap targets at least 56px (48px for text links),
  words beside every icon, colour never used alone.
- Screens are in `src/screens/`, named after their Figma frames.

## Screens

Every screen in the Figma file is built. Open any route below on the preview to jump straight to it.
Tap **Try with example groups** first to load the three example groups.

| Figma frames | Route |
| --- | --- |
| 00D/00E/00F/00I Splash (slow, offline, returning, first open) | `#/` once per visit, or `#/splash/slow`, `/offline`, `/returning`, `/first` |
| 01 Welcome | `#/welcome` |
| 02 Sign in, 02b Enter code, 28 Wrong code, 29 Code expired | `#/sign-in`, `#/sign-in/code` (code `000000` shows the wrong-code state) |
| 03 Your groups, 03b empty, 35 reminder banner, 40 many groups, 42 Completed | `#/groups`, `#/groups?tab=completed` |
| 31 Add to home screen | sheet on `#/groups` after sign in |
| 41 Search | `#/search` |
| 04 Group, 08 Marked paid, 16 Paid out, 27 Still owed, 30 Offline, 39 filters | `#/groups/:id` |
| 05/33 Pay out, 05b Paid out | `#/groups/:id/pay-out`, `/paid-out` |
| 06a/06 Swap turns | `#/groups/:id/swap` |
| 07 Remind | `#/groups/:id/remind` |
| 10 Add person | `#/groups/:id/add-person` |
| 11 Share list | `#/groups/:id/share` |
| 32 Part payment | `#/groups/:id/part/:turn/:member` |
| 09 Person details, 43 Edit payment | `#/groups/:id/people/:member` |
| 18 Edit person, 25 Remove person | `#/groups/:id/people/:member/edit` |
| 12 New group | `#/groups/new` |
| 17 Group complete | any group whose last turn is paid out |
| 19 Group settings, 24 Delete group, 37 Download records | `#/groups/:id/settings`, `/settings/download` |
| 38 Change history | `#/groups/:id/history` |
| 13/13b/13c/20 Members' link | `#/groups/:id/link` |
| 14a/14b/14/34/15 Member view, 14p/34p preview | `#/g/:code` (example group: `#/g/balogun-demo`) |
| 22 Account, 26 Delete all | `#/account` |
| 36 Language | `#/account/language` |
| 21 Privacy | `#/privacy` |
| Landing (desktop 1440, mobile 390) | `#/landing` |
| Admin sign in, dashboard, holder details | `#/admin`, `#/admin/overview`, `#/admin/holders/:id` |

## Not done yet

- Supabase's built-in email only reaches the project's team and a few emails an hour. Set up a
  custom SMTP sender (Authentication > Emails > SMTP) before real holders sign in.
- Two phones editing the same group at once: the later save wins for that group's records.
- Choosing a language saves the setting, but screens are still in English.
- Icons use `lucide-react` as close stand-ins for the Figma icon set, and the market scene on the
  splash is redrawn by hand, because the Figma assets couldn't be downloaded from here.
- Account has an extra optional "Your phone" field so members can contact the holder from their link.
