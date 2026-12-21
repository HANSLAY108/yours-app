'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Heart, Lock, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError('Could not sign in. Please check your email and password.');
        setLoading(false);
        return;
      }

      router.replace('/');
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  return (
    <main
      className="min-h-dvh flex flex-col items-center justify-between px-5 py-8"
      style={{ background: 'var(--chat-bg)' }}
    >
      {/* Top private badge */}
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--surface-bright)]/85 border border-[var(--outline)] text-[var(--foreground-muted)] shadow-xs backdrop-blur-sm">
        <Lock className="w-3.5 h-3.5 text-[var(--primary)]" />
        <span>Private space for two</span>
      </div>

      {/* Center login card */}
      <div className="w-full max-w-[380px] flex flex-col items-center my-auto py-6">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-md"
          style={{
            background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
            boxShadow: '0 10px 24px -6px var(--rose-glow)',
          }}
        >
          <Heart className="w-7 h-7 text-white fill-white/90" />
        </div>

        <h1 className="font-display text-4xl font-bold text-[var(--foreground)] tracking-tight">
          Yours, always
        </h1>
        <p className="text-sm text-[var(--foreground-muted)] mt-1 mb-6 text-center">
          Sign in to open your shared corner.
        </p>

        <form
          onSubmit={handleSubmit}
          className="w-full rounded-3xl p-6 bg-[var(--surface-bright)]/95 border border-[var(--outline)] backdrop-blur-md space-y-4"
          style={{ boxShadow: 'var(--shadow-soft)' }}
        >
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)] mb-1.5"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--foreground-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@ours.love"
                className="w-full pl-10 pr-4 py-3 rounded-2xl text-sm bg-[var(--surface)] border border-[var(--outline)] text-[var(--foreground)] placeholder:text-[var(--foreground-muted)]/60 focus:outline-none focus:border-[var(--primary)] transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--foreground-muted)] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--foreground-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-11 py-3 rounded-2xl text-sm bg-[var(--surface)] border border-[var(--outline)] text-[var(--foreground)] placeholder:text-[var(--foreground-muted)]/60 focus:outline-none focus:border-[var(--primary)] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs font-medium px-3.5 py-2.5 rounded-xl bg-[var(--error-container)] text-[var(--error)]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold text-white transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, var(--primary), var(--primary-container))',
              boxShadow: '0 8px 20px -6px var(--rose-glow)',
            }}
          >
            {loading ? 'Opening our chat...' : 'Open our chat'}
          </button>
        </form>
      </div>

      {/* Footer */}
      <p className="text-xs text-[var(--foreground-muted)] text-center">
        Two accounts · Just for us
      </p>
    </main>
  );
}
