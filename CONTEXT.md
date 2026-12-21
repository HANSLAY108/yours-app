# Context Notes

## Project
- **Name**: Yours — Private two-person romantic chat PWA
- **Workspace**: `c:\Users\tohha\Desktop\Our app`

## Environment Variables (`.env.local` / Vercel)
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-only, used for Web Push fanout)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — Web Push VAPID public key
- `VAPID_PRIVATE_KEY` — Web Push VAPID private key (server-only)
- `VAPID_SUBJECT` — `mailto:you@example.com`

## Key Files
- `SPEC.md`, `PROGRESS.md`, `CONTEXT.md` — Project memory files
- `SETUP.md` — Step-by-step Supabase & VAPID setup instructions
- `DEPLOY.md` — Vercel deploy & iOS/Android PWA install guide
- `supabase/migrations/001_initial.sql` — Single SQL file for Supabase SQL Editor
- `src/middleware.ts` — Session refresh & auth route protection
- `src/app/page.tsx` — Server-rendered entry loading profiles and latest 50 messages
- `src/app/login/page.tsx` — Email/password login screen
- `src/app/settings/page.tsx` & `src/components/SettingsClient.tsx` — Theme, wallpaper, push toggle, logout
- `src/components/ChatRoom.tsx` — Real-time chat, 50-message pagination, presence/typing, read receipts
- `src/components/MessageBubble.tsx` — Text, sticker, and voice bubbles with sent/seen ticks
- `src/components/EmojiStickerPanel.tsx` — `emoji-picker-react` + sticker packs grid
- `src/components/VoiceRecorder.tsx` & `src/components/VoicePlayer.tsx` — MediaRecorder (MP4/WebM) & waveform player
- `src/components/FloatingHearts.tsx` — Heart emoji animation
- `src/app/manifest.ts` & `public/sw.js` — PWA manifest and Web Push service worker
- `src/app/api/push/subscribe/route.ts` & `src/app/api/push/send/route.ts` — Push subscription & delivery APIs
