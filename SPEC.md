# Chat App Specification

## 1. Overview
A private, real-time chat web app for exactly two people. Soft, romantic design, light and dark themes. Installable as a PWA on iPhone and Android. Features: text, voice messages, emojis, stickers.

## 2. Stack
- Framework: Next.js (App Router) with TypeScript
- Styling: Tailwind CSS
- Backend: Supabase (Auth, Postgres, Realtime, Storage)
- Hosting: Vercel
- Emoji picker: `emoji-picker-react`
- Notifications: Web Push with a service worker
- PWA: manifest and service worker

## 3. Users and access
- Exactly two accounts, created manually in Supabase. No public sign-up.
- Email and password login.
- Row Level Security on every table so only these two users can read or write.

## 4. Data model
- `profiles`: `id` (matches auth user), `display_name`, `avatar_url`, `last_seen`, `theme`
- `messages`: `id`, `sender_id`, `type` (`text`, `voice`, `sticker`), `content` (text or emoji), `media_url`, `duration_seconds`, `created_at`, `read_at`
- `sticker_packs`: `id`, `name`, `cover_url`
- `stickers`: `id`, `pack_id`, `image_url`
- `push_subscriptions`: `id`, `user_id`, `subscription` data

## 5. Storage buckets
- `voice`: private, voice note files
- `stickers`: public read, sticker images
- `avatars`: public read

## 6. Features
1. Login: email and password, session persists.
2. Text chat: real-time via Supabase Realtime, auto-scroll, timestamps, date separators.
3. Emojis: picker panel, full emoji set. Sending a heart emoji triggers floating hearts.
4. Stickers: panel with packs and a grid; tap to send as an image message.
5. Voice messages: hold or tap to record with the browser MediaRecorder, pick a supported format (MP4 on iPhone, WebM on Android), upload to storage, play with waveform, duration and speed control.
6. Status: online and typing indicator through Realtime presence, sent and seen ticks.
7. Notifications: push notification when the other person sends a message and the app is closed.
8. Themes: light, dark, auto, with a manual toggle.
9. Settings: theme, wallpaper, notifications, logout.

## 7. Screens
Login, Chat, Emoji and sticker panel, Voice recording state, Settings.

## 8. Design
Blush pink and cream in light mode, deep plum and midnight blue in dark mode, rose accents, rounded bubbles, soft shadows, a handwritten-style font for headings (`Caveat`), rounded sans for messages (`Nunito`), mono for timestamps/durations (`Source Code Pro`).

## 9. Non-functional
- Mobile-first, works at 360px wide and up.
- HTTPS only, required for the microphone.
- Messages load in pages of 50 with scroll-up for older ones.
- Secrets in environment variables, never in code.

## 10. Out of scope for v1
Group chats, video calls, message editing, end-to-end encryption.
