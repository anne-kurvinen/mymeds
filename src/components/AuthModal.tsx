'use client';

import React, { useState } from 'react';
import { Loader2, LogIn, UserPlus, X } from 'lucide-react';
import {
  signInLocalAccount,
  signUpLocalAccount,
  type LocalUser,
} from '@/lib/clientStore';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onAuthenticated: (user: LocalUser) => void;
}

export default function AuthModal({
  isOpen,
  initialMode = 'signin',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === 'signup'
          ? await signUpLocalAccount(email, password)
          : await signInLocalAccount(email, password);

      if (result.error || !result.user) {
        setError(result.error || 'Could not complete request.');
        return;
      }

      setEmail('');
      setPassword('');
      onAuthenticated(result.user);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or create account"
    >
      <div className="w-full max-w-[400px] rounded-3xl border border-[#EAE5E3] bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#1F1D20]">
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </h2>
            <p className="mt-1 text-xs text-[#666066]">
              Optional — MyMeds works fully without signing in.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onClose();
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF8F8] text-[#666066] hover:bg-[#FDECE7]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#FAF8F8] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`min-h-[42px] rounded-xl text-sm font-semibold transition ${
              mode === 'signin'
                ? 'bg-white text-[#1F1D20] shadow-2xs'
                : 'text-[#666066] hover:text-[#1F1D20]'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`min-h-[42px] rounded-xl text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-white text-[#1F1D20] shadow-2xs'
                : 'text-[#666066] hover:text-[#1F1D20]'
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Password</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'signin' ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {mode === 'signin' ? 'Log in' : 'Create account'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] w-full items-center justify-center text-xs font-medium text-[#666066] hover:text-[#1F1D20]"
          >
            Continue without signing in
          </button>
        </form>
      </div>
    </div>
  );
}
