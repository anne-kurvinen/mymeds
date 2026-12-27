'use client';

import React, { useRef, useState } from 'react';
import { Download, LogIn, LogOut, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { LocalUser } from '@/lib/clientStore';
import type { LocalStoreState } from '@/lib/types';

interface SettingsScreenProps {
  store: LocalStoreState;
  user: LocalUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onLoadSampleData: () => Promise<void>;
  onImportBackup: (data: LocalStoreState) => void;
  onClearAll: () => Promise<void>;
}

export default function SettingsScreen({
  store,
  user,
  onOpenAuth,
  onSignOut,
  onLoadSampleData,
  onImportBackup,
  onClearAll,
}: SettingsScreenProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  function handleExport() {
    const blob = new Blob([JSON.stringify(store, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mymeds-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<LocalStoreState>;
        if (!Array.isArray(parsed.medicines)) {
          setImportError('Invalid backup file format.');
          return;
        }
        onImportBackup({
          version: 1,
          medicines: parsed.medicines,
          pickupLogs: Array.isArray(parsed.pickupLogs) ? parsed.pickupLogs : [],
        });
      } catch {
        setImportError('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#1F1D20]">Settings</h2>
        <p className="mt-0.5 text-sm text-[#666066]">Account, local storage &amp; backups</p>
      </div>

      {/* Optional Account Card */}
      <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#666066]">
              Account
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1F1D20]">
              {user ? user.email : 'Using without signing in'}
            </p>
            <p className="mt-0.5 text-xs text-[#666066]">
              {user
                ? 'Signed in on this browser.'
                : 'Sign in or create an account anytime (optional).'}
            </p>
          </div>
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-4 text-sm font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#C81E4B] px-4 text-sm font-semibold text-white hover:bg-[#A6173E]"
            >
              <LogIn className="h-4 w-4" />
              Sign in / Sign up
            </button>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5">
        <dl className="divide-y divide-[#EFEAE8] text-sm">
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Storage</dt>
            <dd className="font-semibold text-[#1F1D20]">This browser only (no login)</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Saved medicines</dt>
            <dd className="font-semibold text-[#1F1D20]">{store.medicines.length}</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-[#666066]">Logged pickups</dt>
            <dd className="text-[#1F1D20]">{store.pickupLogs.length}</dd>
          </div>
        </dl>

        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#FAF8F8] p-3 text-xs text-[#666066]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
          <p>
            Your medicines and prescription PDFs stay privately in this browser&apos;s storage. Use Export/Import to move your list between devices.
          </p>
        </div>
      </div>

      {importError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
          {importError}
        </div>
      )}

      <div className="space-y-3">
        <button
          type="button"
          onClick={onLoadSampleData}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
        >
          Add 5 sample medicines for testing
        </button>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#EAE5E3] bg-white px-4 text-sm font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
          >
            <Download className="h-4 w-4" />
            Export backup
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#EAE5E3] bg-white px-4 text-sm font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
          >
            <Upload className="h-4 w-4" />
            Import backup
          </button>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-white text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="h-4 w-4" />
            Clear all data
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await onClearAll();
                setConfirmClear(false);
              }}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#DC2626] text-sm font-semibold text-white"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#EAE5E3] bg-white px-5 text-sm font-semibold text-[#666066]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
