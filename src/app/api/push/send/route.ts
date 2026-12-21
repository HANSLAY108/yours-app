import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:yours@example.com';

  if (!vapidPublic || !vapidPrivate || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ skipped: true });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { preview } = (await request.json()) as { preview?: string };
  const admin = createAdminClient();

  const [{ data: senderProfile }, { data: subs }] = await Promise.all([
    admin.from('profiles').select('display_name').eq('id', user.id).single(),
    admin.from('push_subscriptions').select('id, subscription').neq('user_id', user.id),
  ]);

  if (!subs || subs.length === 0) {
    return NextResponse.json({ sent: 0 });
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const payload = JSON.stringify({
    title: senderProfile?.display_name || 'Yours',
    body: preview || 'Sent you a message',
    url: '/',
  });

  let sent = 0;
  for (const row of subs) {
    try {
      await webpush.sendNotification(
        row.subscription as unknown as webpush.PushSubscription,
        payload
      );
      sent += 1;
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await admin.from('push_subscriptions').delete().eq('id', row.id);
      }
    }
  }

  return NextResponse.json({ sent });
}
