'use client';

import React from 'react';

export interface HeartBurst {
  id: number;
  left: number;
  size: number;
  duration: number;
  drift: number;
  spin: number;
  delay: number;
  emoji: string;
}

const HEART_EMOJIS = ['❤️', '🩷', '💖', '💕', '💗'];

export function createHeartBurst(count = 12): HeartBurst[] {
  const base = Date.now() + Math.random();
  return Array.from({ length: count }, (_, i) => ({
    id: base + i,
    left: 10 + Math.random() * 80,
    size: 18 + Math.round(Math.random() * 18),
    duration: 2.1 + Math.random() * 1.1,
    drift: Math.round((Math.random() - 0.5) * 90),
    spin: Math.round((Math.random() - 0.5) * 36),
    delay: i * 0.07,
    emoji: HEART_EMOJIS[i % HEART_EMOJIS.length],
  }));
}

export function FloatingHearts({ hearts }: { hearts: HeartBurst[] }) {
  if (hearts.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-50"
    >
      {hearts.map((h) => (
        <span
          key={h.id}
          className="animate-float-heart absolute bottom-16 select-none"
          style={
            {
              left: `${h.left}%`,
              fontSize: `${h.size}px`,
              animationDelay: `${h.delay}s`,
              '--dur': `${h.duration}s`,
              '--drift': `${h.drift}px`,
              '--spin': `${h.spin}deg`,
            } as React.CSSProperties
          }
        >
          {h.emoji}
        </span>
      ))}
    </div>
  );
}
