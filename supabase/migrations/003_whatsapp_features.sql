-- WhatsApp-style chat features: reactions, edit message, delete for everyone
alter table public.messages
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists reactions jsonb not null default '{}'::jsonb;

-- Allow both couple members to update messages (read receipts, reactions, edit & delete own)
drop policy if exists "Recipient can mark messages as read" on public.messages;
drop policy if exists "Couple members can update messages" on public.messages;

create policy "Couple members can update messages"
  on public.messages for update
  using (public.is_couple_member())
  with check (public.is_couple_member());
