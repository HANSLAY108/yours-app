# Deployment & Mobile Install Guide

## 1. Deploy to Vercel
1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repository.
3. Add the following **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (e.g. `mailto:you@example.com`)
4. Click **Deploy**. Vercel automatically serves over HTTPS, which is required for the microphone (`MediaRecorder`) and Web Push service worker.

## 2. Install on iPhone (iOS Safari)
1. Open your deployed Vercel URL in **Safari** (not Chrome or an in-app browser).
2. Tap the **Share** button (square with an upward arrow) at the bottom of the screen.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add** in the top right.
5. Open **Yours** from your Home Screen, log in, and go to **Settings** → toggle **Push notifications** on.

## 3. Install on Android (Chrome)
1. Open your deployed Vercel URL in **Chrome**.
2. Tap the **three-dot menu** (⋮) in the top right (or tap the **Install** banner if shown).
3. Tap **Install app** (or **Add to Home screen**).
4. Confirm by tapping **Install**.
5. Open **Yours** from your Home Screen, log in, and go to **Settings** → toggle **Push notifications** on.

## 4. Adding More Stickers Later
1. Upload sticker images (PNG/SVG/WebP) to the public `stickers` bucket in Supabase Storage (or place them in `public/stickers/`).
2. Insert a row in `sticker_packs` (optional, for a new pack) and rows in `stickers` (`pack_id`, `image_url`, `label`) via the Supabase Table Editor.
