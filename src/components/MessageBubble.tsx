'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Pencil,
  Trash2,
} from 'lucide-react';
import { VoicePlayer } from '@/components/VoicePlayer';
import type { Message } from '@/types/database';

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🙏'] as const;

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  currentUserId?: string;
  repliedMessage?: Message | null;
  repliedSenderName?: string;
  highlighted?: boolean;
  onReply?: (message: Message) => void;
  onReact?: (message: Message, emoji: string) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (message: Message) => void;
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

const URL_REGEX = /(https?:\/\/[^\s<]+)/g;

function renderTextWithLinks(content: string | null, isMine: boolean): React.ReactNode {
  if (!content) return null;
  const parts = content.split(URL_REGEX);
  if (parts.length === 1) return content;

  return parts.map((part, idx) => {
    if (part.startsWith('http://') || part.startsWith('https://')) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 break-all hover:opacity-80 ${
            isMine ? 'text-white' : 'text-[var(--primary)]'
          }`}
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function getMessagePreview(message: Message): string {
  if (message.deleted_at) return 'This message was deleted';
  if (message.type === 'voice') return '🎙️ Voice message';
  if (message.type === 'sticker') return '✨ Sticker';
  return message.content ?? '';
}

export function MessageBubble({
  message,
  isMine,
  currentUserId,
  repliedMessage,
  repliedSenderName,
  highlighted = false,
  onReply,
  onReact,
  onEdit,
  onDelete,
  onJumpToMessage,
}: MessageBubbleProps) {
  const time = formatTime(message.created_at);
  const isSeen = Boolean(message.read_at);
  const isDeleted = Boolean(message.deleted_at);
  const isEdited = Boolean(message.edited_at) && !isDeleted;

  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const groupedReactions = useMemo(() => {
    const reactions = message.reactions ?? {};
    const counts = new Map<string, number>();
    for (const emoji of Object.values(reactions)) {
      if (!emoji) continue;
      counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [message.reactions]);

  const myReaction = currentUserId ? message.reactions?.[currentUserId] ?? null : null;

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

  const hasMenuActions = !isDeleted && Boolean(onReply || onReact || onEdit || onDelete);

  const handleMessageClick = (e: React.MouseEvent) => {
    if (!hasMenuActions) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, audio, input')) return;
    setMenuOpen((prev) => !prev);
  };

  const handleTriggerReply = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    onReply?.(message);
  };

  const handleTriggerReact = (emoji: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    onReact?.(message, emoji);
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setMenuOpen(false);
      }, 650);
    } catch {
      setMenuOpen(false);
    }
  };

  const handleTriggerEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    onEdit?.(message);
  };

  const handleTriggerDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    onDelete?.(message);
  };

  const renderQuotedReply = () => {
    if (!repliedMessage || isDeleted) return null;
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
        {!isDeleted && onReply && (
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
            hasMenuActions ? 'cursor-pointer' : ''
          }`}
        >
          {isDeleted ? (
            <div
              className="px-4 py-2 text-[14px] italic flex items-center gap-1.5 rounded-[22px] bg-[var(--surface-container)]/70 border border-[var(--outline)]/70 text-[var(--foreground-muted)]"
            >
              <Ban className="w-3.5 h-3.5 shrink-0 opacity-75" />
              <span>This message was deleted</span>
            </div>
          ) : message.type === 'sticker' ? (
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
                <p className="whitespace-pre-wrap">{renderTextWithLinks(message.content, isMine)}</p>
              )}
            </div>
          )}

          {/* Reactions pill overlapping bottom edge */}
          {!isDeleted && groupedReactions.length > 0 && (
            <div
              className={`flex items-center gap-1 -mt-2 relative z-10 px-2 py-0.5 rounded-full bg-[var(--surface-bright)] border border-[var(--outline)] shadow-xs w-fit ${
                isMine ? 'ml-auto mr-2' : 'ml-2'
              }`}
            >
              {groupedReactions.map(([emoji, count]) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => handleTriggerReact(emoji, e)}
                  className="inline-flex items-center gap-0.5 text-xs leading-none cursor-pointer hover:scale-110 transition-transform"
                  aria-label={`Reaction ${emoji}`}
                >
                  <span>{emoji}</span>
                  {count > 1 && (
                    <span className="text-[10px] font-semibold text-[var(--foreground-muted)]">
                      {count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Click-to-open WhatsApp-style action & reaction menu */}
          {menuOpen && hasMenuActions && (
            <div
              role="menu"
              className={`absolute z-30 mt-1.5 w-max max-w-[90vw] rounded-2xl bg-[var(--surface-bright)] border border-[var(--outline)] shadow-lg p-1.5 space-y-1 animate-message-in ${
                isMine ? 'right-0' : 'left-0'
              }`}
            >
              {onReact && (
                <div className="flex items-center gap-0.5 pb-1 border-b border-[var(--outline)]/70">
                  {QUICK_REACTIONS.map((emoji) => {
                    const selected = myReaction === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={(e) => handleTriggerReact(emoji, e)}
                        aria-label={`React with ${emoji}`}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-base transition-transform hover:scale-125 cursor-pointer ${
                          selected ? 'bg-[var(--surface-container-high)] ring-1 ring-[var(--primary)]' : 'hover:bg-[var(--surface-container)]'
                        }`}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-col">
                {onReply && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleTriggerReply}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-container)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <CornerUpLeft className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                )}

                {message.type === 'text' && message.content && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => void handleCopy(e)}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-container)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--primary)]" />
                        <span className="text-[var(--primary)]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}

                {isMine && message.type === 'text' && onEdit && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleTriggerEdit}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-container)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}

                {isMine && onDelete && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleTriggerDelete}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--error)] hover:bg-[var(--error-container)]/70 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Timestamp + Edited + Sent/Seen ticks */}
      <div className="flex items-center gap-1 mt-1 px-1 text-[11px] font-mono-num text-[var(--foreground-muted)]">
        {isEdited && <span className="italic opacity-80">Edited</span>}
        <span suppressHydrationWarning>{time}</span>
        {isMine && !isDeleted && (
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
