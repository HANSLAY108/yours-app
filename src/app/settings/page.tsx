import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SettingsClient } from '@/components/SettingsClient';
import type { Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profilesData } = await supabase.from('profiles').select('*');
  const profiles = (profilesData ?? []) as Profile[];
  const myProfile = profiles.find((p) => p.id === user.id) ?? null;
  const partner = profiles.find((p) => p.id !== user.id) ?? null;

  return (
    <SettingsClient
      userId={user.id}
      email={user.email ?? ''}
      initialProfile={myProfile}
      partnerName={partner?.display_name ?? null}
    />
  );
}
