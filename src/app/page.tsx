import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ChatRoom } from '@/components/ChatRoom';
import type { Message, Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: profilesData }, { data: messagesData }] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE),
  ]);

  const profiles = (profilesData ?? []) as Profile[];
  const rawMessages = (messagesData ?? []) as Message[];
  const initialMessages = [...rawMessages].reverse();
  const initialHasMore = rawMessages.length === PAGE_SIZE;

  return (
    <ChatRoom
      currentUserId={user.id}
      initialProfiles={profiles}
      initialMessages={initialMessages}
      initialHasMore={initialHasMore}
    />
  );
}
