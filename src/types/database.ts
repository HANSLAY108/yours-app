export type ThemeMode = 'light' | 'dark' | 'auto';
export type WallpaperPreset = 'blush' | 'cream' | 'lavender' | 'plum';
export type MessageType = 'text' | 'voice' | 'sticker';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  last_seen: string | null;
  theme: ThemeMode;
  wallpaper?: WallpaperPreset;
}

export interface Message {
  id: string;
  sender_id: string;
  type: MessageType;
  content: string | null;
  media_url: string | null;
  duration_seconds: number | null;
  created_at: string;
  read_at: string | null;
  reply_to_id?: string | null;
  edited_at?: string | null;
  deleted_at?: string | null;
  reactions?: Record<string, string> | null;
}

export interface StickerPack {
  id: string;
  name: string;
  cover_url: string | null;
}

export interface Sticker {
  id: string;
  pack_id: string;
  image_url: string;
  label?: string | null;
}

export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  subscription: PushSubscriptionJSON;
  created_at?: string;
}
