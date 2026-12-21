# Supabase Setup Guide

Follow these steps once to set up your private Supabase backend:

1. **Create a Supabase project**
   - Go to [supabase.com](https://supabase.com) and create a new project.
   - Wait for the database to finish provisioning.

2. **Disable public sign-ups**
   - In Supabase Dashboard → **Authentication** → **Providers** → **Email** (or **Sign In / Up** settings), disable **"Allow new users to sign up"** so no one can register publicly.

3. **Run the database migration**
   - Open **SQL Editor** in your Supabase Dashboard.
   - Paste the entire contents of `supabase/migrations/001_initial.sql` and click **Run**.
   - This creates all 5 tables (`profiles`, `messages`, `sticker_packs`, `stickers`, `push_subscriptions`), all 3 storage buckets (`voice`, `stickers`, `avatars`), Row Level Security policies, Realtime publication, and the starter sticker pack.

4. **Create the two user accounts**
   - Go to **Authentication** → **Users** → **Add user** → **Create new user**.
   - Create Account 1 (email + password, check "Auto Confirm User").
   - Create Account 2 (email + password, check "Auto Confirm User").
   - *(Optional)* In **Table Editor** → `profiles`, update each user's `display_name` (e.g. `Claire` and `Lucas`).

5. **Copy your API keys**
   - Go to **Project Settings** → **API**.
   - Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - Copy **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Copy **service_role** key → `SUPABASE_SERVICE_ROLE_KEY`

6. **Generate Web Push VAPID keys**
   - Run `npx web-push generate-vapid-keys` in your terminal.
   - Copy Public Key → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - Copy Private Key → `VAPID_PRIVATE_KEY`
   - Set `VAPID_SUBJECT=mailto:your-email@example.com`

7. **Create `.env.local`**
   - Copy `.env.example` to `.env.local` and fill in all 6 values.
