'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, CornerUpLeft } from 'lucide-react';
import { VoicePlayer } from '@/components/VoicePlayer';
import type { Message } from '@/types/database';

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  repliedMessage?: Message | null;
  repliedSenderName?: string;
  highlighted?: boolean;
  onReply?: (message: Message) => void;
  onJumpToMessage?: (messageId: string) => void;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getMessagePreview(message: Message): string {
  if (message.type === 'voice') return '🎙️ Voice message';
  if (message.type === 'sticker') return '✨ Sticker';
  return message.content ?? '';
}

export function MessageBubble({
  message,
  isMine,
  repliedMessage,
  repliedSenderName,
  highlighted = false,
  onReply,
  onJumpToMessage,
}: MessageBubbleProps) {
  const time = formatTime(message.created_at);
  const isSeen = Boolean(message.read_at);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const handleMessageClick = (e: React.MouseEvent) => {
    if (!onReply) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, audio, input')) return;
    setMenuOpen((prev) => !prev);
  };

  const handleTriggerReply = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    onReply?.(message);
  };

  const renderQuotedReply = () => {
    if (!repliedMessage) return null;
    const preview = getMessagePreview(repliedMessage);

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onJumpToMessage?.(repliedMessage.id);
        }}
        className={`w-full text-left mb-1.5 px-2.5 py-1.5 rounded-xl border-l-[3px] transition-opacity hover:opacity-90 cursor-pointer ${
          isMine && message.type !== 'sticker'
            ? 'bg-white/15 border-white/80 text-white'
            : 'bg-[var(--surface-container)]/80 border-[var(--primary)] text-[var(--foreground)]'
        }`}
      >
        <p
          className={`text-[11px] font-semibold truncate ${
            isMine && message.type !== 'sticker'
              ? 'text-white/95'
              : 'text-[var(--primary)]'
          }`}
        >
          {repliedSenderName ?? 'Message'}
        </p>
        <p
          className={`text-[12px] truncate ${
            isMine && message.type !== 'sticker'
              ? 'text-white/80'
              : 'text-[var(--foreground-muted)]'
          }`}
        >
          {preview}
        </p>
      </button>
    );
  };

  return (
    <div
      id={`msg-${message.id}`}
      ref={wrapperRef}
      className={`group flex flex-col animate-message-in rounded-2xl transition-colors duration-500 ${
        isMine ? 'items-end' : 'items-start'
      } ${highlighted ? 'bg-[var(--rose-glow)]/40 -mx-2 px-2 py-1' : ''}`}
    >
      <div
        className={`relative flex items-center gap-1.5 max-w-full ${
          isMine ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        {/* Subtle desktop hover reply button */}
        {onReply && (
          <button
            type="button"
            onClick={handleTriggerReply}
            aria-label="Reply to message"
            className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--primary)] hover:bg-[var(--surface-container)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
          >
            <CornerUpLeft className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Message content */}
        <div
          onClick={handleMessageClick}
          className={`relative max-w-[82vw] sm:max-w-[72%] lg:max-w-[60%] ${
            onReply ? 'cursor-pointer' : ''
          }`}
        >
          {message.type === 'sticker' ? (
            <div className="p-1.5 rounded-3xl bg-[var(--surface-bright)]/70 border border-[var(--outline)]/60 shadow-xs">
              {renderQuotedReply()}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={message.media_url ?? ''}
                alt="Sticker"
                className="w-32 h-32 object-contain rounded-2xl"
              />
            </div>
          ) : (
            <div
              className={`px-4 py-2.5 text-[15px] leading-relaxed break-words ${
                isMine
                  ? 'text-[var(--bubble-mine-text)] rounded-[22px] rounded-br-[6px]'
                  : 'bg-[var(--bubble-theirs)] text-[var(--bubble-theirs-text)] border border-[var(--outline)]/80 rounded-[22px] rounded-bl-[6px]'
              }`}
              style={{
                background: isMine
                  ? 'linear-gradient(135deg, var(--bubble-mine), var(--bubble-mine-end))'
                  : undefined,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              {renderQuotedReply()}
              {message.type === 'voice' && message.media_url ? (
                <VoicePlayer
                  mediaUrl={message.media_url}
                  durationSeconds={message.duration_seconds}
                  isMine={isMine}
                />
              ) : (
                <p className="whitespace-pre-wrap">{message.content}</p>
              )}
            </div>
          )}

          {/* Click-to-open action menu */}
          {menuOpen && onReply && (
            <div
              role="menu"
              className={`absolute z-20 mt-1.5 py-1 px-1 rounded-2xl bg-[var(--surface-bright)] border border-[var(--outline)] shadow-lg animate-message-in ${
                isMine ? 'right-0' : 'left-0'
              }`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleTriggerReply}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-container)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer transition-colors"
              >
                <CornerUpLeft className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Timestamp + Sent/Seen ticks */}
      <div className="flex items-center gap-1 mt-1 px-1 text-[11px] font-mono-num text-[var(--foreground-muted)]">
        <span suppressHydrationWarning>{time}</span>
        {isMine && (
          <span
            className={`inline-flex items-center gap-0.5 ${
              isSeen ? 'seen-glow font-semibold' : ''
            }`}
            aria-label={isSeen ? 'Seen' : 'Sent'}
          >
            {isSeen ? (
              <>
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Seen</span>
              </>
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
          </span>
        )}
      </div>
    </div>
  );
}
