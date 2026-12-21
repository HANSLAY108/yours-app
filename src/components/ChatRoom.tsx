'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  Monitor,
  Moon,
  Pencil,
  Search,
  Send,
  Settings,
  Smile,
  Sun,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { containsHeartEmoji } from '@/lib/hearts';
import { playNotificationChime } from '@/lib/sound';
import { useTheme } from '@/components/ThemeProvider';
import { createHeartBurst, FloatingHearts, type HeartBurst } from '@/components/FloatingHearts';
import { getMessagePreview, MessageBubble } from '@/components/MessageBubble';
import { EmojiStickerPanel } from '@/components/EmojiStickerPanel';
import { VoiceRecorder, type RecordedVoice } from '@/components/VoiceRecorder';
import type { Message, Profile, ThemeMode } from '@/types/database';

const PAGE_SIZE = 50;

interface ChatRoomProps {
  currentUserId: string;
  initialProfiles: Profile[];
  initialMessages: Message[];
  initialHasMore: boolean;
}

function getDateLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatLastSeen(iso: string | null | undefined): string {
  if (!iso) return 'Private corner';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `Last seen ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last seen ${diffHr}h ago`;
  return `Last seen ${new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export function ChatRoom({
  currentUserId,
  initialProfiles,
  initialMessages,
  initialHasMore,
}: ChatRoomProps) {
  const supabase = useMemo(() => createClient(), []);
  const { theme, setTheme } = useTheme();

  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  const [partnerOnline, setPartnerOnline] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [hearts, setHearts] = useState<HeartBurst[]>([]);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchIdx, setSearchMatchIdx] = useState(0);

  const [isNearBottom, setIsNearBottom] = useState(true);
  const [unreadWhileScrolled, setUnreadWhileScrolled] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isNearBottomRef = useRef(true);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const partner = useMemo(
    () => profiles.find((p) => p.id !== currentUserId) ?? null,
    [profiles, currentUserId]
  );

  const messagesById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const msg of messages) {
      map.set(msg.id, msg);
    }
    return map;
  }, [messages]);

  const getSenderName = useCallback(
    (senderId: string) =>
      senderId === currentUserId ? 'You' : partner?.display_name ?? 'Partner',
    [currentUserId, partner?.display_name]
  );

  const handleReply = useCallback((message: Message) => {
    setEditingMessage(null);
    setReplyingTo(message);
    requestAnimationFrame(() => {
      messageInputRef.current?.focus();
    });
  }, []);

  const handleStartEdit = useCallback((message: Message) => {
    if (message.type !== 'text' || message.deleted_at) return;
    setReplyingTo(null);
    setShowPicker(false);
    setEditingMessage(message);
    setText(message.content ?? '');
    requestAnimationFrame(() => {
      messageInputRef.current?.focus();
    });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingMessage(null);
    setText('');
  }, []);

  const handleReact = useCallback(
    async (message: Message, emoji: string) => {
      if (message.deleted_at) return;
      const prevReactions = message.reactions ?? {};
      const nextReactions: Record<string, string> = { ...prevReactions };

      if (nextReactions[currentUserId] === emoji) {
        delete nextReactions[currentUserId];
      } else {
        nextReactions[currentUserId] = emoji;
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, reactions: nextReactions } : m))
      );

      const { error } = await supabase
        .from('messages')
        .update({ reactions: nextReactions })
        .eq('id', message.id);

      if (error) {
        setMessages((prev) =>
          prev.map((m) => (m.id === message.id ? { ...m, reactions: prevReactions } : m))
        );
        const missingColumn =
          error.message?.includes('reactions') || error.code === 'PGRST204';
        setSendError(
          missingColumn
            ? 'Please run supabase/migrations/003_whatsapp_features.sql in Supabase SQL Editor to enable reactions.'
            : 'Could not update reaction.'
        );
      }
    },
    [currentUserId, supabase]
  );

  const handleDelete = useCallback(
    async (message: Message) => {
      if (message.sender_id !== currentUserId || message.deleted_at) return;
      const deletedAt = new Date().toISOString();
      const snapshot = message;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? { ...m, deleted_at: deletedAt, content: null, reactions: {} }
            : m
        )
      );
      if (editingMessage?.id === message.id) {
        setEditingMessage(null);
        setText('');
      }
      if (replyingTo?.id === message.id) {
        setReplyingTo(null);
      }

      const { error } = await supabase
        .from('messages')
        .update({ deleted_at: deletedAt, content: null, reactions: {} })
        .eq('id', message.id)
        .eq('sender_id', currentUserId);

      if (error) {
        setMessages((prev) =>
          prev.map((m) => (m.id === message.id ? snapshot : m))
        );
        const missingColumn =
          error.message?.includes('deleted_at') || error.code === 'PGRST204';
        setSendError(
          missingColumn
            ? 'Please run supabase/migrations/003_whatsapp_features.sql in Supabase SQL Editor to enable delete.'
            : 'Could not delete message.'
        );
      }
    },
    [currentUserId, editingMessage?.id, replyingTo?.id, supabase]
  );

  const handleJumpToMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMessageId(messageId);
    if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedMessageId(null);
    }, 1800);
  }, []);

  // In-chat search matches
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return messages.filter(
      (m) =>
        !m.deleted_at &&
        m.type === 'text' &&
        (m.content ?? '').toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const handleToggleSearch = useCallback(() => {
    setShowSearch((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        setSearchQuery('');
        setSearchMatchIdx(0);
      }
      return next;
    });
  }, []);

  const activeSearchMatchIdx =
    searchMatches.length === 0
      ? 0
      : Math.min(searchMatchIdx, searchMatches.length - 1);

  const handleSearchStep = useCallback(
    (delta: number) => {
      if (searchMatches.length === 0) return;
      const nextIdx =
        (activeSearchMatchIdx + delta + searchMatches.length) %
        searchMatches.length;
      setSearchMatchIdx(nextIdx);
      handleJumpToMessage(searchMatches[nextIdx].id);
    },
    [searchMatches, activeSearchMatchIdx, handleJumpToMessage]
  );

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    };
  }, []);

  const triggerHearts = useCallback(() => {
    const burst = createHeartBurst(12);
    setHearts((prev) => [...prev, ...burst]);
    setTimeout(() => {
      const ids = new Set(burst.map((b) => b.id));
      setHearts((prev) => prev.filter((h) => !ids.has(h.id)));
    }, 3600);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' });
    setUnreadWhileScrolled(0);
    setIsNearBottom(true);
    isNearBottomRef.current = true;
  }, []);

  // Scroll to bottom on initial mount
  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, []);

  // Mark unread partner messages as read when visible
  const markPartnerMessagesRead = useCallback(async () => {
    if (document.visibilityState !== 'visible') return;
    const unreadIds = messages
      .filter((m) => m.sender_id !== currentUserId && !m.read_at)
      .map((m) => m.id);

    if (unreadIds.length === 0) return;

    const now = new Date().toISOString();
    const { error } = await supabase
      .from('messages')
      .update({ read_at: now })
      .in('id', unreadIds);

    if (!error) {
      setMessages((prev) =>
        prev.map((m) => (unreadIds.includes(m.id) ? { ...m, read_at: now } : m))
      );
    }
  }, [messages, currentUserId, supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void markPartnerMessagesRead();
    }, 0);
    return () => clearTimeout(timer);
  }, [markPartnerMessagesRead]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void markPartnerMessagesRead();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [markPartnerMessagesRead]);

  // Realtime messages & profile updates
  useEffect(() => {
    const channel = supabase
      .channel('yours-messages-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id !== currentUserId) {
            playNotificationChime();
          }
          if (incoming.type === 'text' && containsHeartEmoji(incoming.content)) {
            triggerHearts();
          }
          if (isNearBottomRef.current || incoming.sender_id === currentUserId) {
            setTimeout(() => scrollToBottom('smooth'), 40);
          } else {
            setUnreadWhileScrolled((prev) => prev + 1);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? updated : m))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const updated = payload.new as Profile;
          setProfiles((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, currentUserId, scrollToBottom, triggerHearts]);

  // Realtime Presence for online & typing status
  useEffect(() => {
    const presenceChannel = supabase.channel('yours-presence', {
      config: { presence: { key: currentUserId } },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState<{ typing?: boolean }>();
        const otherKeys = Object.keys(state).filter((k) => k !== currentUserId);
        setPartnerOnline(otherKeys.length > 0);
        const isTyping = otherKeys.some((k) =>
          state[k]?.some((entry) => Boolean(entry.typing))
        );
        setPartnerTyping(isTyping);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ typing: false, online_at: new Date().toISOString() });
        }
      });

    presenceChannelRef.current = presenceChannel;

    // Update last_seen periodically
    const updateLastSeen = () => {
      void supabase
        .from('profiles')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', currentUserId);
    };
    updateLastSeen();
    const interval = setInterval(updateLastSeen, 60000);

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(presenceChannel);
    };
  }, [supabase, currentUserId]);

  const setTypingPresence = useCallback((typing: boolean) => {
    const channel = presenceChannelRef.current;
    if (!channel) return;
    void channel.track({ typing, online_at: new Date().toISOString() });
  }, []);

  const handleTextChange = (value: string) => {
    setText(value);
    setTypingPresence(value.trim().length > 0);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTypingPresence(false);
    }, 2200);
  };

  // Pagination: load older 50 messages on scroll-up
  const loadOlderMessages = async () => {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;

    setLoadingOlder(true);
    const oldest = messages[0].created_at;

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .lt('created_at', oldest)
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE);

    setLoadingOlder(false);
    if (error || !data) return;

    const older = [...data].reverse() as Message[];
    setMessages((prev) => [...older, ...prev]);
    setHasMore(data.length === PAGE_SIZE);

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop = container.scrollHeight - prevScrollHeight;
      }
    });
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setIsNearBottom(nearBottom);
    if (nearBottom) {
      setUnreadWhileScrolled(0);
    }
    if (el.scrollTop < 60 && hasMore && !loadingOlder) {
      void loadOlderMessages();
    }
  };

  const notifyPartnerPush = (preview: string) => {
    void fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preview }),
    }).catch(() => {});
  };

  const sendTextMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    // Save edit mode
    if (editingMessage) {
      const target = editingMessage;
      if (trimmed === (target.content ?? '').trim()) {
        setEditingMessage(null);
        setText('');
        return;
      }

      const editedAt = new Date().toISOString();
      setSending(true);
      setSendError(null);
      setEditingMessage(null);
      setText('');
      setTypingPresence(false);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === target.id ? { ...m, content: trimmed, edited_at: editedAt } : m
        )
      );

      const { error } = await supabase
        .from('messages')
        .update({ content: trimmed, edited_at: editedAt })
        .eq('id', target.id)
        .eq('sender_id', currentUserId);

      setSending(false);
      if (error) {
        setMessages((prev) => prev.map((m) => (m.id === target.id ? target : m)));
        const missingColumn =
          error.message?.includes('edited_at') || error.code === 'PGRST204';
        setSendError(
          missingColumn
            ? 'Please run supabase/migrations/003_whatsapp_features.sql in Supabase SQL Editor to enable editing.'
            : 'Message could not be edited.'
        );
        setEditingMessage(target);
        setText(trimmed);
      }
      return;
    }

    const replyTarget = replyingTo;
    setSending(true);
    setSendError(null);
    setText('');
    setReplyingTo(null);
    setTypingPresence(false);

    if (containsHeartEmoji(trimmed)) {
      triggerHearts();
    }

    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: currentUserId,
        type: 'text',
        content: trimmed,
        ...(replyTarget ? { reply_to_id: replyTarget.id } : {}),
      })
      .select()
      .single();

    setSending(false);

    if (error || !data) {
      const missingColumn =
        replyTarget &&
        (error?.message?.includes('reply_to_id') || error?.code === 'PGRST204');
      setSendError(
        missingColumn
          ? 'Please run supabase/migrations/002_add_reply_to.sql in Supabase SQL Editor to enable replies.'
          : 'Message could not be sent.'
      );
      setText(trimmed);
      if (replyTarget) setReplyingTo(replyTarget);
      return;
    }

    setMessages((prev) =>
      prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]
    );
    scrollToBottom('smooth');
    notifyPartnerPush(trimmed);
  };

  const sendStickerMessage = async (stickerUrl: string) => {
    if (sending) return;
    const replyTarget = replyingTo;
    setSending(true);
    setSendError(null);
    setShowPicker(false);
    setReplyingTo(null);

    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: currentUserId,
        type: 'sticker',
        media_url: stickerUrl,
        ...(replyTarget ? { reply_to_id: replyTarget.id } : {}),
      })
      .select()
      .single();

    setSending(false);
    if (error || !data) {
      const missingColumn =
        replyTarget &&
        (error?.message?.includes('reply_to_id') || error?.code === 'PGRST204');
      setSendError(
        missingColumn
          ? 'Please run supabase/migrations/002_add_reply_to.sql in Supabase SQL Editor to enable replies.'
          : 'Sticker could not be sent.'
      );
      if (replyTarget) setReplyingTo(replyTarget);
      return;
    }

    setMessages((prev) =>
      prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]
    );
    scrollToBottom('smooth');
    notifyPartnerPush('Sent you a sticker ✨');
  };

  const sendVoiceMessage = async (voice: RecordedVoice) => {
    const replyTarget = replyingTo;
    setSending(true);
    setSendError(null);
    setReplyingTo(null);

    const cleanMimeType = voice.mimeType.split(';')[0].trim() || 'audio/webm';
    const filePath = `${currentUserId}/${Date.now()}.${voice.extension}`;
    const { error: uploadError } = await supabase.storage
      .from('voice')
      .upload(filePath, voice.blob, {
        contentType: cleanMimeType,
        upsert: false,
      });

    if (uploadError) {
      setSending(false);
      setSendError(`Voice note upload failed: ${uploadError.message}`);
      if (replyTarget) setReplyingTo(replyTarget);
      return;
    }

    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: currentUserId,
        type: 'voice',
        media_url: filePath,
        duration_seconds: voice.durationSeconds,
        ...(replyTarget ? { reply_to_id: replyTarget.id } : {}),
      })
      .select()
      .single();

    setSending(false);
    if (error || !data) {
      const missingColumn =
        replyTarget &&
        (error?.message?.includes('reply_to_id') || error?.code === 'PGRST204');
      setSendError(
        missingColumn
          ? 'Please run supabase/migrations/002_add_reply_to.sql in Supabase SQL Editor to enable replies.'
          : 'Voice note could not be sent.'
      );
      if (replyTarget) setReplyingTo(replyTarget);
      return;
    }

    setMessages((prev) =>
      prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]
    );
    scrollToBottom('smooth');
    notifyPartnerPush('Sent you a voice message 🎙️');
  };

  const partnerFirstChar = Array.from((partner?.display_name ?? '').trim())[0];
  const partnerInitial = partnerFirstChar ? partnerFirstChar.toUpperCase() : 'Y';

  const handleQuickTheme = async (next: ThemeMode) => {
    setTheme(next);
    await supabase.from('profiles').update({ theme: next }).eq('id', currentUserId);
  };

  return (
    <div className="h-dvh w-full flex justify-center bg-[var(--background)] lg:p-5">
      <FloatingHearts hearts={hearts} />

      <div
        className="h-full w-full max-w-5xl flex overflow-hidden lg:rounded-3xl lg:border lg:border-[var(--outline)]/80"
        style={{ boxShadow: 'var(--shadow-soft)' }}
      >
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-76 xl:w-80 flex-col justify-between p-5 bg-[var(--surface-bright)]/90 border-r border-[var(--outline)]/70 shrink-0">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-xs"
                  style={{
                    background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
                  }}
                >
                  <Heart className="w-4 h-4 fill-white/90" />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold leading-none text-[var(--foreground)]">
                    Yours
                  </p>
                  <p className="text-[11px] text-[var(--foreground-muted)]">
                    Private space for two
                  </p>
                </div>
              </div>
              <Link
                href="/settings"
                aria-label="Open settings"
                className="p-2 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] transition-colors"
              >
                <Settings className="w-4 h-4" />
              </Link>
            </div>

            {/* Partner card */}
            <div className="p-4 rounded-3xl bg-[var(--surface)] border border-[var(--outline)]/80 flex flex-col items-center text-center">
              <div className="relative mb-3">
                {partner?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={partner.avatar_url}
                    alt={partner.display_name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[var(--outline)]"
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center font-display text-3xl font-bold text-white"
                    style={{
                      background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                    }}
                  >
                    {partnerInitial}
                  </div>
                )}
                <span
                  className={`absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--surface)] ${
                    partnerOnline ? 'bg-[var(--tertiary)]' : 'bg-[var(--outline-strong)]/50'
                  }`}
                />
              </div>

              <h2 className="font-display text-2xl font-bold text-[var(--foreground)] leading-tight">
                {partner?.display_name ?? 'Your partner'}
              </h2>
              <p suppressHydrationWarning className="text-xs text-[var(--foreground-muted)] mt-1">
                {partnerTyping ? (
                  <span className="text-[var(--primary)] font-semibold">Typing...</span>
                ) : partnerOnline ? (
                  'Online now'
                ) : (
                  formatLastSeen(partner?.last_seen)
                )}
              </p>
            </div>
          </div>

          {/* Quick Theme Toggle */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--surface)] border border-[var(--outline)]">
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
                    onClick={() => void handleQuickTheme(id)}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--surface-container)] text-[var(--primary)]'
                        : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-center text-[var(--foreground-muted)]">
              Two accounts · Just for us
            </p>
          </div>
        </aside>

        {/* Main Chat Column */}
        <div
          className="h-full flex-1 flex flex-col relative overflow-hidden"
          style={{ background: 'var(--chat-bg)' }}
        >
          {/* Top Header */}
          <header className="flex items-center justify-between px-4 lg:px-6 py-3 bg-[var(--surface-bright)]/85 backdrop-blur-md border-b border-[var(--outline)]/80 shrink-0 z-10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0 lg:hidden">
                {partner?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={partner.avatar_url}
                    alt={partner.display_name}
                    className="w-10 h-10 rounded-full object-cover border border-[var(--outline)]"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-display text-xl font-bold text-white"
                    style={{
                      background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                    }}
                  >
                    {partnerInitial}
                  </div>
                )}
                <span
                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[var(--surface-bright)] ${
                    partnerOnline ? 'bg-[var(--tertiary)]' : 'bg-[var(--outline-strong)]/50'
                  }`}
                  aria-label={partnerOnline ? 'Online' : 'Offline'}
                />
              </div>

              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold leading-none text-[var(--foreground)] truncate">
                  {partner?.display_name ?? 'Yours'}
                </h1>
                <p suppressHydrationWarning className="text-xs text-[var(--foreground-muted)] mt-0.5 truncate">
                  {partnerTyping ? (
                    <span className="text-[var(--primary)] font-semibold">Typing...</span>
                  ) : partnerOnline ? (
                    'Online now'
                  ) : (
                    formatLastSeen(partner?.last_seen)
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleSearch}
                aria-label={showSearch ? 'Close search' : 'Search messages'}
                className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                  showSearch
                    ? 'bg-[var(--surface-container)] text-[var(--primary)]'
                    : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)]'
                }`}
              >
                <Search className="w-5 h-5" />
              </button>

              <Link
                href="/settings"
                aria-label="Open settings"
                className="lg:hidden p-2.5 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] transition-colors"
              >
                <Settings className="w-5 h-5" />
              </Link>
            </div>
          </header>

          {/* In-chat Search Bar */}
          {showSearch && (
            <div className="px-4 lg:px-6 py-2 bg-[var(--surface-bright)]/95 border-b border-[var(--outline)]/80 flex items-center gap-2 shrink-0 z-10 animate-message-in">
              <Search className="w-4 h-4 text-[var(--foreground-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  const q = val.trim().toLowerCase();
                  if (q) {
                    const matches = messages.filter(
                      (m) =>
                        !m.deleted_at &&
                        m.type === 'text' &&
                        (m.content ?? '').toLowerCase().includes(q)
                    );
                    if (matches.length > 0) {
                      const lastIdx = matches.length - 1;
                      setSearchMatchIdx(lastIdx);
                      handleJumpToMessage(matches[lastIdx].id);
                    } else {
                      setSearchMatchIdx(0);
                    }
                  } else {
                    setSearchMatchIdx(0);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchStep(e.shiftKey ? 1 : -1);
                  } else if (e.key === 'Escape') {
                    handleToggleSearch();
                  }
                }}
                placeholder="Search messages..."
                aria-label="Search messages"
                className="flex-1 min-w-0 bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-muted)]/70 focus:outline-none"
              />
              {searchQuery.trim() && (
                <span className="text-[11px] font-mono-num text-[var(--foreground-muted)] whitespace-nowrap">
                  {searchMatches.length === 0
                    ? '0 results'
                    : `${activeSearchMatchIdx + 1}/${searchMatches.length}`}
                </span>
              )}
              {searchMatches.length > 1 && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSearchStep(-1)}
                    aria-label="Previous match"
                    className="p-1 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchStep(1)}
                    aria-label="Next match"
                    className="p-1 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleToggleSearch}
                aria-label="Close search"
                className="p-1 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Message List */}
          <main
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto scrollbar-soft px-4 lg:px-6 py-4 space-y-3"
          >
            {loadingOlder && (
              <div className="flex justify-center py-2">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
              </div>
            )}

            {hasMore && !loadingOlder && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadOlderMessages()}
                  className="text-xs px-3 py-1 rounded-full bg-[var(--surface-bright)]/80 border border-[var(--outline)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  Load older messages
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
                <div className="w-14 h-14 rounded-full bg-[var(--surface-container)] flex items-center justify-center mb-3">
                  <Heart className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <p className="font-display text-2xl font-bold text-[var(--foreground)]">
                  Your quiet corner is ready
                </p>
                <p className="text-sm text-[var(--foreground-muted)] mt-1 max-w-xs">
                  Send a sweet note, a sticker, or a voice message to start your conversation.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => {
                const currentLabel = getDateLabel(msg.created_at);
                const prevLabel =
                  index > 0 ? getDateLabel(messages[index - 1].created_at) : null;
                const showDateSeparator = currentLabel !== prevLabel;

                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && (
                      <div className="flex justify-center my-3">
                        <span suppressHydrationWarning className="px-3 py-1 rounded-full text-[11px] font-medium bg-[var(--surface-bright)]/80 border border-[var(--outline)]/70 text-[var(--foreground-muted)] shadow-2xs">
                          {currentLabel}
                        </span>
                      </div>
                    )}
                    <MessageBubble
                      message={msg}
                      isMine={msg.sender_id === currentUserId}
                      currentUserId={currentUserId}
                      repliedMessage={msg.reply_to_id ? messagesById.get(msg.reply_to_id) ?? null : null}
                      repliedSenderName={
                        msg.reply_to_id && messagesById.get(msg.reply_to_id)
                          ? getSenderName(messagesById.get(msg.reply_to_id)!.sender_id)
                          : undefined
                      }
                      highlighted={highlightedMessageId === msg.id}
                      onReply={handleReply}
                      onReact={(m, emoji) => void handleReact(m, emoji)}
                      onEdit={handleStartEdit}
                      onDelete={(m) => void handleDelete(m)}
                      onJumpToMessage={handleJumpToMessage}
                    />
                  </React.Fragment>
                );
              })
            )}

            <div ref={bottomAnchorRef} />
          </main>

          {/* Scroll to bottom floating button */}
          {!isNearBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              aria-label="Scroll to latest messages"
              className="absolute right-4 lg:right-6 bottom-20 z-20 w-10 h-10 rounded-full bg-[var(--surface-bright)] border border-[var(--outline)] shadow-md flex items-center justify-center text-[var(--foreground)] hover:text-[var(--primary)] hover:bg-[var(--surface-container)] transition-all cursor-pointer animate-message-in"
            >
              <ChevronDown className="w-5 h-5" />
              {unreadWhileScrolled > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[var(--primary)] text-white text-[11px] font-bold flex items-center justify-center shadow-xs">
                  {unreadWhileScrolled}
                </span>
              )}
            </button>
          )}

          {/* Error banner */}
          {sendError && (
            <div
              role="alert"
              className="mx-4 lg:mx-6 mb-2 px-3 py-2 rounded-xl text-xs font-medium bg-[var(--error-container)] text-[var(--error)] flex items-center justify-between"
            >
              <span>{sendError}</span>
              <button
                type="button"
                onClick={() => setSendError(null)}
                className="underline ml-2 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Emoji / Sticker Panel */}
          {showPicker && (
            <EmojiStickerPanel
              onSelectEmoji={(emoji) => {
                handleTextChange(`${text}${emoji}`);
              }}
              onSelectSticker={(url) => void sendStickerMessage(url)}
            />
          )}

          {/* Bottom Input Bar */}
          <footer className="px-3 lg:px-5 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] bg-[var(--surface-bright)]/90 backdrop-blur-md border-t border-[var(--outline)]/80 shrink-0">
            {editingMessage && (
              <div className="mb-2 flex items-center gap-2 pl-3 pr-2 py-2 rounded-2xl bg-[var(--surface)] border border-[var(--outline)] border-l-4 border-l-[var(--secondary)] animate-message-in">
                <Pencil className="w-3.5 h-3.5 text-[var(--secondary)] shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[var(--secondary)] truncate">
                    Editing message
                  </p>
                  <p className="text-xs text-[var(--foreground-muted)] truncate">
                    {editingMessage.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  aria-label="Cancel editing"
                  className="p-1.5 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {replyingTo && !editingMessage && (
              <div className="mb-2 flex items-center gap-2 pl-3 pr-2 py-2 rounded-2xl bg-[var(--surface)] border border-[var(--outline)] border-l-4 border-l-[var(--primary)] animate-message-in">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[var(--primary)] truncate">
                    Replying to {getSenderName(replyingTo.sender_id)}
                  </p>
                  <p className="text-xs text-[var(--foreground-muted)] truncate">
                    {getMessagePreview(replyingTo)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  aria-label="Cancel reply"
                  className="p-1.5 rounded-full text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-container)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form onSubmit={sendTextMessage} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPicker((prev) => !prev)}
                aria-label={showPicker ? 'Close emoji and sticker panel' : 'Open emoji and sticker panel'}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isRecordingVoice
                    ? 'hidden'
                    : showPicker
                      ? 'bg-[var(--surface-container)] text-[var(--primary)]'
                      : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-container)]/60'
                }`}
              >
                <Smile className="w-5 h-5" />
              </button>

              <input
                ref={messageInputRef}
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                onFocus={() => setShowPicker(false)}
                placeholder="Write something sweet..."
                aria-label="Message input"
                className={`flex-1 min-w-0 px-4 py-2.5 rounded-full text-[15px] bg-[var(--surface)] border border-[var(--outline)] text-[var(--foreground)] placeholder:text-[var(--foreground-muted)]/70 focus:outline-none focus:border-[var(--primary)] transition-colors ${
                  isRecordingVoice ? 'hidden' : ''
                }`}
              />

              {editingMessage ? (
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  aria-label="Save edited message"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
                  style={{
                    background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
                    boxShadow: '0 6px 16px -4px var(--rose-glow)',
                  }}
                >
                  <Check className="w-5 h-5" />
                </button>
              ) : text.trim().length > 0 && !isRecordingVoice ? (
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
                  style={{
                    background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
                    boxShadow: '0 6px 16px -4px var(--rose-glow)',
                  }}
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <div className={isRecordingVoice ? 'flex-1 min-w-0' : 'shrink-0'}>
                  <VoiceRecorder
                    onSend={(voice) => void sendVoiceMessage(voice)}
                    onRecordingChange={setIsRecordingVoice}
                    disabled={sending}
                  />
                </div>
              )}
            </form>
          </footer>
        </div>
      </div>
    </div>
  );
}
