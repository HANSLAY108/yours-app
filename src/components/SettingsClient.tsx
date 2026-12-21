'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Theme as EmojiTheme } from 'emoji-picker-react';
import {
  ArrowLeft,
  Bell,
  Check,
  LogOut,
  Monitor,
  Moon,
  Smile,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  isNotificationSoundEnabled,
  playNotificationChime,
  setNotificationSoundEnabled,
} from '@/lib/sound';
import { useTheme } from '@/components/ThemeProvider';
import type { Profile, ThemeMode, WallpaperPreset } from '@/types/database';

const EmojiPicker = dynamic(() => import('emoji-picker-react'), {
  ssr: false,
  loading: () => (
    <div className="h-[300px] flex items-center justify-center text-xs text-[var(--foreground-muted)]">
      Loading emojis...
    </div>
  ),
});

interface SettingsClientProps {
  userId: string;
  email: string;
  initialProfile: Profile | null;
  partnerName: string | null;
}

const WALLPAPERS: Array<{
  id: WallpaperPreset;
  label: string;
  swatch: string;
}> = [
  { id: 'blush', label: 'Blush', swatch: '#FCE7EA' },
  { id: 'cream', label: 'Cream', swatch: '#FFFDF8' },
  { id: 'lavender', label: 'Lavender', swatch: '#EFE4FA' },
  { id: 'plum', label: 'Plum', swatch: '#251C34' },
];

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SettingsClient({
  userId,
  email,
  initialProfile,
  partnerName,
}: SettingsClientProps) {
  const router = useRouter();
  const { theme, resolvedTheme, setTheme, wallpaper, setWallpaper } = useTheme();

  const [displayName, setDisplayName] = useState(
    initialProfile?.display_name ?? email.split('@')[0] ?? 'You'
  );
  const [savingName, setSavingName] = useState(false);
  const [savedName, setSavedName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setSoundEnabled(isNotificationSoundEnabled());
    if (initialProfile?.theme) setTheme(initialProfile.theme);
    if (initialProfile?.wallpaper) setWallpaper(initialProfile.wallpaper);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setPushEnabled(Boolean(sub));
      })
      .catch(() => {});
  }, []);

  const handleThemeChange = async (next: ThemeMode) => {
    setTheme(next);
    const supabase = createClient();
    await supabase.from('profiles').update({ theme: next }).eq('id', userId);
  };

  const handleWallpaperChange = async (next: WallpaperPreset) => {
    setWallpaper(next);
    const supabase = createClient();
    await supabase.from('profiles').update({ wallpaper: next }).eq('id', userId);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      setNameError('Display name cannot be empty.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: trimmed })
      .eq('id', userId);
    setSavingName(false);
    if (error) {
      setNameError('Could not save your name. Please try again.');
      return;
    }
    setDisplayName(trimmed);
    setSavedName(true);
    setShowEmojiPicker(false);
    setTimeout(() => setSavedName(false), 2000);
  };

  const handleInsertEmoji = (emoji: string) => {
    const input = nameInputRef.current;
    if (!input) {
      setDisplayName((prev) => `${prev}${emoji}`);
      return;
    }
    const start = input.selectionStart ?? displayName.length;
    const end = input.selectionEnd ?? displayName.length;
    const next = displayName.slice(0, start) + emoji + displayName.slice(end);
    setDisplayName(next);
    requestAnimationFrame(() => {
      input.focus();
      const cursor = start + emoji.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const togglePushNotifications = async () => {
    if (pushBusy) return;
    setPushStatus(null);

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('Push notifications are not supported in this browser.');
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushStatus('VAPID public key is not configured yet.');
      return;
    }

    setPushBusy(true);
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      if (pushEnabled) {
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          await fetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: existing.endpoint }),
          });
          await existing.unsubscribe();
        }
        setPushEnabled(false);
        setPushStatus('Push notifications turned off.');
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setPushStatus('Notification permission was not granted.');
          setPushBusy(false);
          return;
        }

        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });

        const res = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: subscription.toJSON() }),
        });

        if (!res.ok) {
          throw new Error('Subscription save failed');
        }
        setPushEnabled(true);
        setPushStatus('Push notifications enabled.');
      }
    } catch {
      setPushStatus('Could not update push notification settings.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  const firstChar = Array.from(displayName.trim())[0];
  const initial = firstChar ? firstChar.toUpperCase() : 'Y';

  return (
    <div className="min-h-dvh w-full flex justify-center bg-[var(--background)] lg:p-5">
      <div
        className="min-h-dvh lg:min-h-0 max-w-3xl mx-auto w-full flex flex-col lg:rounded-3xl lg:border lg:border-[var(--outline)]/80 overflow-hidden"
        style={{ background: 'var(--chat-bg)', boxShadow: 'var(--shadow-soft)' }}
      >
      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-3.5 bg-[var(--surface-bright)]/85 backdrop-blur-md border-b border-[var(--outline)]/80 sticky top-0 z-10">
        <Link
          href="/"
          aria-label="Back to chat"
          className="p-2 -ml-1 rounded-full text-[var(--foreground)] hover:bg-[var(--surface-container)] transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-display text-3xl font-bold text-[var(--foreground)] leading-none">
          Settings
        </h1>
      </header>

      <main className="flex-1 px-4 py-5 space-y-5">
        {/* Profile Card */}
        <section
          className="rounded-3xl p-4 bg-[var(--surface-bright)]/95 border border-[var(--outline)] space-y-3"
          style={{ boxShadow: 'var(--shadow-soft)' }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center font-display text-2xl font-bold text-white shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
              }}
            >
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl font-bold text-[var(--foreground)] leading-tight truncate">
                {displayName}
              </p>
              <p className="text-xs text-[var(--foreground-muted)] truncate">{email}</p>
              {partnerName && (
                <p className="text-xs text-[var(--primary)] font-medium mt-0.5">
                  Connected with {partnerName}
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveName} className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <input
                ref={nameInputRef}
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                maxLength={50}
                aria-label="Display name"
                placeholder="Your name (emojis welcome)"
                className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl text-sm bg-[var(--surface)] border border-[var(--outline)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                aria-label={showEmojiPicker ? 'Close emoji picker' : 'Add emoji to name'}
                aria-expanded={showEmojiPicker}
                className={`p-2 rounded-2xl border transition-colors cursor-pointer shrink-0 ${
                  showEmojiPicker
                    ? 'bg-[var(--surface-container-high)] border-[var(--primary)] text-[var(--primary)]'
                    : 'bg-[var(--surface)] border-[var(--outline)] text-[var(--foreground-muted)] hover:text-[var(--primary)]'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={savingName}
                className="px-4 py-2 rounded-2xl text-xs font-semibold bg-[var(--surface-container)] text-[var(--primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-60 shrink-0"
              >
                {savedName ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Saved
                  </>
                ) : savingName ? (
                  'Saving...'
                ) : (
                  'Save'
                )}
              </button>
            </div>

            {nameError && (
              <p className="text-xs text-[var(--error)] px-1">{nameError}</p>
            )}

            {showEmojiPicker && (
              <div className="rounded-2xl overflow-hidden border border-[var(--outline)] bg-[var(--surface)]">
                <EmojiPicker
                  onEmojiClick={(emojiData) => handleInsertEmoji(emojiData.emoji)}
                  theme={resolvedTheme === 'dark' ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                  width="100%"
                  height={300}
                  lazyLoadEmojis
                  previewConfig={{ showPreview: false }}
                  searchPlaceHolder="Search emojis..."
                />
              </div>
            )}
          </form>
        </section>

        {/* Appearance */}
        <section
          className="rounded-3xl p-4 bg-[var(--surface-bright)]/95 border border-[var(--outline)] space-y-3"
          style={{ boxShadow: 'var(--shadow-soft)' }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)]">
            Appearance
          </h2>

          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[var(--surface)] border border-[var(--outline)]">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'auto', label: 'Auto', icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => void handleThemeChange(id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-container)] text-[var(--primary)] shadow-2xs'
                      : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[var(--foreground-muted)]">
            Blush &amp; cream by day, deep plum &amp; midnight blue by night.
          </p>
        </section>

        {/* Chat Wallpaper */}
        <section
          className="rounded-3xl p-4 bg-[var(--surface-bright)]/95 border border-[var(--outline)] space-y-3"
          style={{ boxShadow: 'var(--shadow-soft)' }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)]">
            Chat wallpaper
          </h2>

          <div className="grid grid-cols-4 gap-3">
            {WALLPAPERS.map((wp) => {
              const active = wallpaper === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => void handleWallpaperChange(wp.id)}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group"
                >
                  <span
                    className={`w-full h-14 rounded-2xl border-2 transition-transform group-active:scale-95 ${
                      active
                        ? 'border-[var(--primary)] ring-2 ring-[var(--rose-glow)]'
                        : 'border-[var(--outline)]'
                    }`}
                    style={{ backgroundColor: wp.swatch }}
                  />
                  <span
                    className={`text-xs ${
                      active
                        ? 'font-semibold text-[var(--primary)]'
                        : 'text-[var(--foreground-muted)]'
                    }`}
                  >
                    {wp.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Notifications */}
        <section
          className="rounded-3xl p-4 bg-[var(--surface-bright)]/95 border border-[var(--outline)] space-y-2.5"
          style={{ boxShadow: 'var(--shadow-soft)' }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)]">
            Notifications
          </h2>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--surface-container)] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-[var(--primary)]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Push notifications
                </p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  Gentle alerts when {partnerName ?? 'your partner'} writes
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pushEnabled}
              aria-label="Toggle push notifications"
              disabled={pushBusy}
              onClick={() => void togglePushNotifications()}
              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                pushEnabled ? 'bg-[var(--primary)]' : 'bg-[var(--outline-strong)]/40'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  pushEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {pushStatus && (
            <p className="text-xs text-[var(--foreground-muted)] pt-1">{pushStatus}</p>
          )}

          <div className="border-t border-[var(--outline)]/70 pt-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--surface-container)] flex items-center justify-center shrink-0">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[var(--primary)]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[var(--foreground-muted)]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Message sound
                </p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  Gentle chime when a new message arrives
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => playNotificationChime(true)}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--surface-container)] text-[var(--primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
              >
                Preview
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Toggle message sound"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  setNotificationSoundEnabled(next);
                  if (next) playNotificationChime(true);
                }}
                className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  soundEnabled ? 'bg-[var(--primary)]' : 'bg-[var(--outline-strong)]/40'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Logout */}
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          className="w-full py-3.5 rounded-2xl bg-[var(--error-container)] text-[var(--error)] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-4 h-4" />
          <span>{loggingOut ? 'Logging out...' : 'Log out'}</span>
        </button>
      </main>
      </div>
    </div>
  );
}
