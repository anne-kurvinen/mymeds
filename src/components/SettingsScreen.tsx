'use client';

import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { formatShortDate } from '@/lib/reminders';
import type { UserPublic } from '@/lib/types';

interface SettingsScreenProps {
  user: UserPublic;
  medicineCount: number;
  onSignOut: () => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

export default function SettingsScreen({
  user,
  medicineCount,
  onSignOut,
  onLoadSampleData,
}: SettingsScreenProps) {
  const [loadingSample, setLoadingSample] = useState(false);

  async function handleSample() {
    setLoadingSample(true);
    try {
      await onLoadSampleData();
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#1F1D20]">Settings</h2>
        <p className="mt-0.5 text-sm text-[#666066]">Account information</p>
      </div>

      <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5">
        <dl className="divide-y divide-[#EFEAE8] text-sm">
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Email</dt>
            <dd className="font-semibold text-[#1F1D20]">{user.email}</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Account created</dt>
            <dd className="text-[#1F1D20]">{formatShortDate(user.createdAt.slice(0, 10))}</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Saved medicines</dt>
            <dd className="text-[#1F1D20]">{medicineCount}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>

        <button
          type="button"
          disabled={loadingSample}
          onClick={handleSample}
          className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#EAE5E3] bg-white px-4 text-sm font-medium text-[#666066] transition hover:bg-[#FDECE7] hover:text-[#1F1D20] disabled:opacity-50"
        >
          {loadingSample ? 'Adding sample medicines…' : 'Add 5 sample medicines for testing'}
        </button>
      </div>
    </div>
  );
}
