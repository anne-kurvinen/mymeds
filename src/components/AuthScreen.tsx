'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { UserPublic } from '@/lib/types';

interface AuthScreenProps {
  onAuthenticated: (user: UserPublic) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/signin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as { user?: UserPublic; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      onAuthenticated(data.user);
    } catch {
      setError('Could not connect to the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FDECE7]/50 px-4 py-10">
      <div className="w-full max-w-[400px] rounded-3xl border border-[#EAE5E3] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <g transform="rotate(-42 14 14)">
              <rect
                x="3"
                y="8.5"
                width="22"
                height="11"
                rx="5.5"
                fill="#FFFFFF"
                stroke="#C81E4B"
                strokeWidth="2.2"
              />
              <path
                d="M14 8.5H19.5C22.5376 8.5 25 10.9624 25 14C25 17.0376 22.5376 19.5 19.5 19.5H14V8.5Z"
                fill="#C81E4B"
              />
            </g>
          </svg>
          <span className="text-xl font-bold tracking-tight text-[#C81E4B]">MyMeds</span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[#1F1D20]">
          {mode === 'signin' ? 'Sign in' : 'Create account'}
        </h1>
        <p className="mt-1 text-sm text-[#666066]">
          Keep track of your medicines, pickups, and prescription renewals.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#FAF8F8] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition ${
              mode === 'signin'
                ? 'bg-white text-[#1F1D20] shadow-2xs'
                : 'text-[#666066] hover:text-[#1F1D20]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-white text-[#1F1D20] shadow-2xs'
                : 'text-[#666066] hover:text-[#1F1D20]'
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-[#1F1D20]">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3.5 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-[#1F1D20]">Password</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3.5 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
