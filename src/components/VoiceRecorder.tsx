'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Trash2 } from 'lucide-react';

export interface RecordedVoice {
  blob: Blob;
  durationSeconds: number;
  mimeType: string;
  extension: string;
}

interface VoiceRecorderProps {
  onSend: (voice: RecordedVoice) => void;
  onRecordingChange?: (recording: boolean) => void;
  disabled?: boolean;
}

function pickSupportedAudioFormat(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'audio/webm', extension: 'webm' };
  }

  // Prefer MP4/AAC for iOS Safari, WebM/Opus for Android/Chrome
  const candidates: Array<{ mimeType: string; extension: string }> = [
    { mimeType: 'audio/mp4;codecs=mp4a.40.2', extension: 'm4a' },
    { mimeType: 'audio/mp4', extension: 'm4a' },
    { mimeType: 'audio/webm;codecs=opus', extension: 'webm' },
    { mimeType: 'audio/webm', extension: 'webm' },
    { mimeType: 'audio/ogg;codecs=opus', extension: 'ogg' },
  ];

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }

  return { mimeType: '', extension: 'webm' };
}

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function nowMs(): number {
  return Date.now();
}

export function VoiceRecorder({
  onSend,
  onRecordingChange,
  disabled,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const cancelledRef = useRef(false);
  const pointerStartXRef = useRef<number | null>(null);
  const holdModeRef = useRef(false);

  const cleanupStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => cleanupStream();
  }, []);

  const startRecording = async () => {
    if (disabled || isRecording) return;
    setError(null);
    cancelledRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice recording requires HTTPS and a supported browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const { mimeType, extension } = pickSupportedAudioFormat();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = Math.max(1, Math.round((nowMs() - startTimeRef.current) / 1000));
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const finalExt = finalType.includes('mp4') ? 'm4a' : extension;
        const blob = new Blob(chunksRef.current, { type: finalType });
        cleanupStream();
        setIsRecording(false);
        onRecordingChange?.(false);
        setSeconds(0);

        if (!cancelledRef.current && blob.size > 0) {
          onSend({
            blob,
            durationSeconds: elapsed,
            mimeType: finalType,
            extension: finalExt,
          });
        }
      };

      startTimeRef.current = nowMs();
      recorder.start(250);
      setIsRecording(true);
      onRecordingChange?.(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((nowMs() - startTimeRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 300) {
          stopAndSend();
        }
      }, 250);
    } catch {
      setError('Microphone access is needed for voice notes.');
      cleanupStream();
      setIsRecording(false);
      onRecordingChange?.(false);
    }
  };

  const stopAndSend = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      cancelledRef.current = false;
      recorder.stop();
    }
  };

  const cancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    cancelledRef.current = true;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanupStream();
      setIsRecording(false);
      onRecordingChange?.(false);
      setSeconds(0);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isRecording) return;
    pointerStartXRef.current = e.clientX;
    holdModeRef.current = false;
    const downAt = Date.now();

    const onMove = (moveEvt: PointerEvent) => {
      if (pointerStartXRef.current !== null && pointerStartXRef.current - moveEvt.clientX > 70) {
        cancelRecording();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      // Only auto-send on release if recording actually started and was held > 350ms
      const recorder = mediaRecorderRef.current;
      if (
        recorder &&
        recorder.state === 'recording' &&
        Date.now() - downAt > 350 &&
        !cancelledRef.current
      ) {
        stopAndSend();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    void startRecording();
  };

  if (isRecording) {
    return (
      <div className="flex items-center gap-2 w-full animate-message-in">
        <button
          type="button"
          onClick={cancelRecording}
          aria-label="Cancel voice recording"
          className="p-2.5 rounded-full text-[var(--error)] bg-[var(--error-container)] hover:opacity-90 transition-opacity cursor-pointer shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <div className="flex-1 flex items-center justify-between px-4 py-2.5 rounded-full bg-[var(--surface-container)] border border-[var(--outline)]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)] animate-pulse" />
            <span className="text-xs font-medium text-[var(--foreground-muted)]">
              Recording · tap send or trash
            </span>
          </div>
          <span className="text-xs font-semibold font-mono-num text-[var(--primary)]">
            {formatTimer(seconds)}
          </span>
        </div>

        <button
          type="button"
          onClick={stopAndSend}
          aria-label="Send voice message"
          className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
            boxShadow: '0 6px 16px -4px var(--rose-glow)',
          }}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      {error && (
        <span
          role="alert"
          className="absolute bottom-12 right-0 w-56 text-[11px] px-3 py-2 rounded-xl bg-[var(--error-container)] text-[var(--error)] shadow-md z-20"
        >
          {error}
        </span>
      )}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        disabled={disabled}
        aria-label="Hold or tap to record voice message"
        title="Hold or tap to record"
        className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 disabled:opacity-50 cursor-pointer touch-none select-none"
        style={{
          background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
          boxShadow: '0 6px 16px -4px var(--rose-glow)',
        }}
      >
        <Mic className="w-4 h-4" />
      </button>
    </div>
  );
}
