'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface VoicePlayerProps {
  mediaUrl: string;
  durationSeconds: number | null;
  isMine: boolean;
}

const WAVEFORM_BARS = [
  0.35, 0.65, 0.45, 0.85, 0.6, 0.95, 0.5, 0.75, 0.4, 0.88, 0.7, 0.55,
  0.9, 0.45, 0.68, 0.82, 0.42, 0.76, 0.58, 0.92, 0.48, 0.72, 0.52, 0.36,
];

const SPEEDS = [1, 1.5, 2] as const;

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function VoicePlayer({ mediaUrl, durationSeconds, isMine }: VoicePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSeconds ?? 0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [playError, setPlayError] = useState(false);

  const speed = SPEEDS[speedIndex];

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.playbackRate = speed;
    }
  }, [speed]);

  const resolveAudioUrl = async (): Promise<string | null> => {
    if (signedUrl) return signedUrl;
    if (mediaUrl.startsWith('http') || mediaUrl.startsWith('blob:')) {
      setSignedUrl(mediaUrl);
      return mediaUrl;
    }

    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from('voice')
      .createSignedUrl(mediaUrl, 3600);

    if (error || !data?.signedUrl) {
      return null;
    }
    setSignedUrl(data.signedUrl);
    return data.signedUrl;
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    setPlayError(false);
    setLoading(true);
    const url = await resolveAudioUrl();
    setLoading(false);

    if (!url) {
      setPlayError(true);
      return;
    }

    if (audio.src !== url) {
      audio.src = url;
    }
    audio.playbackRate = speed;

    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setPlayError(true);
    }
  };

  const handleSeek = (barIndex: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || Number.isNaN(audio.duration)) return;
    const ratio = (barIndex + 1) / WAVEFORM_BARS.length;
    audio.currentTime = ratio * audio.duration;
    setProgress(ratio);
  };

  const cycleSpeed = () => {
    setSpeedIndex((prev) => (prev + 1) % SPEEDS.length);
  };

  return (
    <div className="flex items-center gap-2.5 min-w-[210px] max-w-[260px]">
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (d && Number.isFinite(d)) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress(el.currentTime / el.duration);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(0);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        disabled={loading}
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
          isMine
            ? 'bg-white/20 text-white hover:bg-white/30'
            : 'bg-[var(--primary)] text-white hover:opacity-90'
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-[2.5px] h-7" role="group" aria-label="Voice waveform">
          {WAVEFORM_BARS.map((height, idx) => {
            const barRatio = (idx + 1) / WAVEFORM_BARS.length;
            const active = barRatio <= progress;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSeek(idx)}
                aria-label={`Seek to ${Math.round(barRatio * 100)}%`}
                className="flex-1 h-full flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`w-[2.5px] rounded-full transition-colors ${
                    active
                      ? isMine
                        ? 'bg-white'
                        : 'bg-[var(--primary)]'
                      : isMine
                        ? 'bg-white/40'
                        : 'bg-[var(--outline-strong)]/40'
                  }`}
                  style={{ height: `${Math.round(height * 22)}px` }}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono-num">
          <span className={isMine ? 'text-white/85' : 'text-[var(--foreground-muted)]'}>
            {playError
              ? "Couldn't play"
              : isPlaying || currentTime > 0
                ? formatDuration(currentTime)
                : formatDuration(duration)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`Playback speed ${speed}x`}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
              isMine
                ? 'bg-white/20 text-white hover:bg-white/30'
                : 'bg-[var(--surface-container)] text-[var(--foreground)] hover:bg-[var(--surface-container-high)]'
            }`}
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}
