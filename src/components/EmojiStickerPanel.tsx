'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Theme as EmojiTheme } from 'emoji-picker-react';
import { Search, Smile, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import type { Sticker, StickerPack } from '@/types/database';

const EmojiPicker = dynamic(() => import('emoji-picker-react'), {
  ssr: false,
  loading: () => (
    <div className="h-[320px] flex items-center justify-center text-xs text-[var(--foreground-muted)]">
      Loading emojis...
    </div>
  ),
});

interface EmojiStickerPanelProps {
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker: (stickerUrl: string) => void;
}

const FALLBACK_PACK: StickerPack = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Sunday Love Pack',
  cover_url: '/stickers/warm-hug.svg',
};

const FALLBACK_STICKERS: Sticker[] = [
  { id: 's1', pack_id: FALLBACK_PACK.id, image_url: '/stickers/warm-hug.svg', label: 'Warm hug' },
  { id: 's2', pack_id: FALLBACK_PACK.id, image_url: '/stickers/love-note.svg', label: 'Love note' },
  { id: 's3', pack_id: FALLBACK_PACK.id, image_url: '/stickers/goodnight.svg', label: 'Goodnight' },
  { id: 's4', pack_id: FALLBACK_PACK.id, image_url: '/stickers/for-you.svg', label: 'For you' },
  { id: 's5', pack_id: FALLBACK_PACK.id, image_url: '/stickers/miss-you.svg', label: 'Miss you' },
  { id: 's6', pack_id: FALLBACK_PACK.id, image_url: '/stickers/coffee-date.svg', label: 'Coffee date' },
];

export function EmojiStickerPanel({
  onSelectEmoji,
  onSelectSticker,
}: EmojiStickerPanelProps) {
  const { resolvedTheme } = useTheme();
  const [tab, setTab] = useState<'emoji' | 'stickers'>('emoji');
  const [packs, setPacks] = useState<StickerPack[]>([FALLBACK_PACK]);
  const [stickers, setStickers] = useState<Sticker[]>(FALLBACK_STICKERS);
  const [activePackId, setActivePackId] = useState<string>(FALLBACK_PACK.id);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadStickers = async () => {
      const supabase = createClient();
      const [{ data: packData }, { data: stickerData }] = await Promise.all([
        supabase.from('sticker_packs').select('*').order('name'),
        supabase.from('stickers').select('*'),
      ]);

      if (!mounted) return;
      if (packData && packData.length > 0) {
        setPacks(packData);
        setActivePackId(packData[0].id);
      }
      if (stickerData && stickerData.length > 0) {
        setStickers(stickerData);
      }
    };
    void loadStickers();
    return () => {
      mounted = false;
    };
  }, []);

  const visibleStickers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return stickers.filter((s) => {
      if (query) {
        return (s.label ?? '').toLowerCase().includes(query);
      }
      return s.pack_id === activePackId;
    });
  }, [stickers, activePackId, search]);

  const activePack = packs.find((p) => p.id === activePackId) ?? packs[0];

  return (
    <div
      className="w-full border-t border-[var(--outline)] bg-[var(--surface-bright)]/95 backdrop-blur-md animate-message-in"
      role="region"
      aria-label="Emoji and sticker picker"
    >
      {/* Tab switcher */}
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2">
        <button
          type="button"
          onClick={() => setTab('emoji')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'emoji'
              ? 'bg-[var(--surface-container)] text-[var(--primary)] border border-[var(--outline)]'
              : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-container)]/50'
          }`}
        >
          <Smile className="w-3.5 h-3.5" />
          <span>Emoji</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('stickers')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'stickers'
              ? 'bg-[var(--surface-container)] text-[var(--primary)] border border-[var(--outline)]'
              : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-container)]/50'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Stickers</span>
        </button>
      </div>

      {tab === 'emoji' ? (
        <div className="px-2 pb-2">
          <EmojiPicker
            onEmojiClick={(emojiData) => onSelectEmoji(emojiData.emoji)}
            theme={resolvedTheme === 'dark' ? EmojiTheme.DARK : EmojiTheme.LIGHT}
            width="100%"
            height={310}
            lazyLoadEmojis
            previewConfig={{ showPreview: false }}
            searchPlaceHolder="Search emojis..."
          />
        </div>
      ) : (
        <div className="px-3 pb-3 h-[318px] flex flex-col">
          {/* Search */}
          <div className="relative mb-2.5">
            <Search className="w-3.5 h-3.5 text-[var(--foreground-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search love notes, hugs, moons..."
              className="w-full pl-8 pr-3 py-2 rounded-full text-xs bg-[var(--surface)] border border-[var(--outline)] text-[var(--foreground)] placeholder:text-[var(--foreground-muted)]/70 focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* Pack pills */}
          {packs.length > 1 && !search.trim() && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-soft">
              {packs.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setActivePackId(pack.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    pack.id === activePackId
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-container)] text-[var(--foreground-muted)]'
                  }`}
                >
                  {pack.name}
                </button>
              ))}
            </div>
          )}

          {/* Pack header */}
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-lg font-bold text-[var(--foreground)]">
              {search.trim() ? 'Search results' : activePack?.name}
            </span>
            <span className="text-[11px] text-[var(--foreground-muted)]">
              {visibleStickers.length} stickers
            </span>
          </div>

          {/* Sticker grid */}
          <div className="flex-1 overflow-y-auto scrollbar-soft grid grid-cols-3 sm:grid-cols-4 gap-2.5 pr-0.5">
            {visibleStickers.map((sticker) => (
              <button
                key={sticker.id}
                type="button"
                onClick={() => onSelectSticker(sticker.image_url)}
                className="flex flex-col items-center gap-1 p-2 rounded-2xl bg-[var(--surface)] border border-[var(--outline)]/70 hover:border-[var(--primary)] active:scale-95 transition-all cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sticker.image_url}
                  alt={sticker.label ?? 'Sticker'}
                  className="w-16 h-16 object-contain"
                />
                {sticker.label && (
                  <span className="text-[11px] text-[var(--foreground-muted)] truncate w-full text-center">
                    {sticker.label}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
