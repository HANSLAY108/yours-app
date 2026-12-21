# Progress Checklist

## Phase 1: Setup
- [x] Create `SPEC.md`, `PROGRESS.md`, `CONTEXT.md`
- [x] Initialize Next.js (App Router, TypeScript, Tailwind CSS) project
- [x] Install dependencies (`@supabase/supabase-js`, `@supabase/ssr`, `emoji-picker-react`, `lucide-react`, `web-push`)
- [x] Create `.env.example` and Supabase browser/server/admin clients
- [x] Set up design system tokens (light/dark themes, typography, animations)

## Phase 2: Database
- [x] Write SQL migration (`supabase/migrations/001_initial.sql`) for tables, buckets, RLS policies, and realtime publication
- [x] Document manual Supabase setup steps in `SETUP.md`

## Phase 3: Auth
- [x] Login screen (`/login`) with email/password, session persistence, no public sign-up
- [x] Next.js middleware (`src/middleware.ts`) for route protection

## Phase 4: Text chat
- [x] Message list with 50-message pagination and scroll-up for older messages
- [x] Input bar, Realtime subscription, auto-scroll, timestamps, date separators

## Phase 5: Emojis
- [x] `emoji-picker-react` panel integration
- [x] Floating hearts animation when sending/receiving heart emojis

## Phase 6: Stickers
- [x] Sticker panel with packs and grid
- [x] Tap to send as image message
- [x] Starter pack of SVG stickers in `public/stickers/` + seeded pack data in `001_initial.sql`

## Phase 7: Voice messages
- [x] MediaRecorder hook with automatic format selection (MP4 on iOS/Safari, WebM on Android/Chrome)
- [x] Hold or tap to record UI with slide/tap to cancel
- [x] Upload to private `voice` bucket and play via signed URLs with waveform, duration, and speed control

## Phase 8: Presence and status
- [x] Realtime Presence for online status and typing indicator
- [x] Sent and seen ticks (`read_at` updates)

## Phase 9: Themes and settings
- [x] Light, dark, auto theme system with manual toggle
- [x] Settings screen: theme, wallpaper choice (Blush, Cream, Lavender, Plum), notifications toggle, logout

## Phase 10: PWA and push
- [x] Web App Manifest (`src/app/manifest.ts`) and custom PNG app icons (`public/icons/`)
- [x] Service worker (`public/sw.js`) for Web Push notifications
- [x] Push subscription API (`/api/push/subscribe`, `/api/push/send`) using `web-push`

## Phase 11: Polish and test
- [x] Loading, error, and empty states
- [x] Accessibility basics (`aria-label`, `role="alert"`, `role="switch"`, semantic landmarks)
- [x] TypeScript (`tsc --noEmit`), ESLint (`npm run lint`), and production build (`npm run build`) verified passing

## Phase 12: Deploy
- [x] Vercel deployment instructions, environment variables list, iOS & Android PWA install guide (`DEPLOY.md`)

## Decisions Log
- App name: **Yours** (matching the design system).
- Fonts: `Caveat` (headings/names), `Nunito` (body/messages), `Source Code Pro` (timestamps/durations) via `next/font/google`.
- Tailwind CSS v4 with CSS custom properties for light/dark theme tokens and wallpaper presets.
- Voice bucket is private; playback uses Supabase signed URLs (`createSignedUrl`).
- Removed `cacheComponents` from `next.config.ts` so cookie-authenticated Server Components render dynamically without PPR build conflicts.
