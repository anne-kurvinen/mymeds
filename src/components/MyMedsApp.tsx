'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Pill, Plus, Settings } from 'lucide-react';
import { getCoreReminders, getLocalDateString } from '@/lib/reminders';
import type { AccountDataBundle, DoseLog, Medicine, PickupLog, UserPublic } from '@/lib/types';
import AddPrescriptionScreen from './AddPrescriptionScreen';
import AuthScreen from './AuthScreen';
import MedicineDetailScreen from './MedicineDetailScreen';
import MedicinesScreen from './MedicinesScreen';
import SettingsScreen from './SettingsScreen';
import TodayScreen from './TodayScreen';

type Screen = 'today' | 'medicines' | 'add' | 'detail' | 'settings';

export default function MyMedsApp() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>([]);
  const [pickupLogs, setPickupLogs] = useState<PickupLog[]>([]);

  const [screen, setScreen] = useState<Screen>('today');
  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const refreshAccount = useCallback(async () => {
    try {
      const res = await fetch('/api/account', { cache: 'no-store' });
      if (!res.ok) {
        setUser(null);
        setMedicines([]);
        setDoseLogs([]);
        setPickupLogs([]);
        return;
      }
      const data = (await res.json()) as AccountDataBundle;
      setUser(data.user);
      setMedicines(data.medicines || []);
      setDoseLogs(data.doseLogs || []);
      setPickupLogs(data.pickupLogs || []);
    } catch {
      setUser(null);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshAccount();
  }, [refreshAccount]);

  async function handleAuthenticated(loggedInUser: UserPublic) {
    setUser(loggedInUser);
    setCheckingAuth(true);
    await refreshAccount();
    setScreen('today');
  }

  async function handleSignOut() {
    await fetch('/api/auth/signout', { method: 'POST' });
    setUser(null);
    setMedicines([]);
    setDoseLogs([]);
    setPickupLogs([]);
    setSelectedMedId(null);
    setScreen('today');
  }

  async function handleMarkPickedUp(medicineId: string) {
    const res = await fetch('/api/pickups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        medicineId,
        pickedUpDate: getLocalDateString(),
      }),
    });
    if (res.ok) {
      await refreshAccount();
      showToast('Pickup marked — pickups left updated');
    }
  }

  async function handleLoadSampleData() {
    const res = await fetch('/api/account/demo', { method: 'POST' });
    if (res.ok) {
      await refreshAccount();
      setScreen('today');
      showToast('Added 5 sample medicines');
    }
  }

  function openMedicineDetail(medId: string) {
    setSelectedMedId(medId);
    setScreen('detail');
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F8] text-sm text-[#666066]">
        Loading MyMeds…
      </div>
    );
  }

  // Screen 1: Sign up / Sign in
  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const todayStr = getLocalDateString();
  const reminders = getCoreReminders(medicines, pickupLogs, todayStr);
  const overdueCount = reminders.filter((r) => r.urgency === 'overdue').length;
  const selectedMed = selectedMedId
    ? medicines.find((m) => m.id === selectedMedId) || null
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F8]">
      {/* Top Bar: Mobile shows Logo + Settings; Desktop shows Logo + Today, Medicines, Add, Settings */}
      <header className="sticky top-0 z-20 border-b border-[#EAE5E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setScreen('today')}
            className="flex min-h-[44px] items-center gap-2 text-left"
          >
            <svg
              width="26"
              height="26"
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
            <span className="text-lg font-bold tracking-tight text-[#C81E4B]">MyMeds</span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => setScreen('today')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                screen === 'today'
                  ? 'bg-[#FDECE7] text-[#C81E4B]'
                  : 'text-[#666066] hover:bg-[#FAF8F8] hover:text-[#1F1D20]'
              }`}
            >
              Today
              {overdueCount > 0 && (
                <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {overdueCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setScreen('medicines')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                screen === 'medicines' || screen === 'detail'
                  ? 'bg-[#FDECE7] text-[#C81E4B]'
                  : 'text-[#666066] hover:bg-[#FAF8F8] hover:text-[#1F1D20]'
              }`}
            >
              Medicines
              <span className="text-xs font-normal text-[#666066]">({medicines.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setScreen('add')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition ${
                screen === 'add'
                  ? 'bg-[#A6173E] text-white'
                  : 'bg-[#C81E4B] text-white hover:bg-[#A6173E]'
              }`}
            >
              <Plus className="h-4 w-4" />
              Add
            </button>

            <button
              type="button"
              onClick={() => setScreen('settings')}
              className={`ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium transition ${
                screen === 'settings'
                  ? 'bg-[#FDECE7] text-[#C81E4B]'
                  : 'text-[#666066] hover:bg-[#FAF8F8] hover:text-[#1F1D20]'
              }`}
            >
              <Settings className="h-4 w-4" />
              Settings
            </button>
          </nav>

          {/* Mobile Settings Button */}
          <button
            type="button"
            onClick={() => setScreen('settings')}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl md:hidden ${
              screen === 'settings'
                ? 'bg-[#FDECE7] text-[#C81E4B]'
                : 'text-[#666066] hover:bg-[#FAF8F8]'
            }`}
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-12">
        {screen === 'today' && (
          <TodayScreen
            medicines={medicines}
            pickupLogs={pickupLogs}
            onMarkPickedUp={handleMarkPickedUp}
            onOpenAdd={() => setScreen('add')}
            onSelectMedicine={openMedicineDetail}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {screen === 'add' && (
          <AddPrescriptionScreen
            onSaved={async () => {
              await refreshAccount();
              setScreen('today');
              showToast('Medicines saved');
            }}
            onCancel={() => setScreen('today')}
          />
        )}

        {screen === 'medicines' && (
          <MedicinesScreen
            medicines={medicines}
            pickupLogs={pickupLogs}
            onSelectMedicine={openMedicineDetail}
            onOpenAdd={() => setScreen('add')}
          />
        )}

        {screen === 'detail' && selectedMed && (
          <MedicineDetailScreen
            key={selectedMed.id}
            medicine={selectedMed}
            doseLogs={doseLogs}
            pickupLogs={pickupLogs}
            onBack={() => setScreen('medicines')}
            onUpdated={refreshAccount}
            onMarkPickedUp={handleMarkPickedUp}
            onDeleted={async () => {
              await refreshAccount();
              setSelectedMedId(null);
              setScreen('medicines');
              showToast('Medicine deleted');
            }}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            user={user}
            medicineCount={medicines.length}
            onSignOut={handleSignOut}
            onLoadSampleData={handleLoadSampleData}
          />
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 md:bottom-6">
          <div className="rounded-xl bg-[#1F1D20] px-4 py-3 text-center text-sm font-medium text-white shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation: Exactly 3 tabs — Today, Medicines, Add */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#EAE5E3] bg-white/95 px-3 py-2 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setScreen('today')}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
              screen === 'today' ? 'bg-[#FDECE7] text-[#C81E4B]' : 'text-[#666066]'
            }`}
          >
            <div className="relative">
              <CalendarCheck2 className="h-5 w-5" />
              {overdueCount > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {overdueCount}
                </span>
              )}
            </div>
            <span>Today</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('medicines')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
              screen === 'medicines' || screen === 'detail'
                ? 'bg-[#FDECE7] text-[#C81E4B]'
                : 'text-[#666066]'
            }`}
          >
            <Pill className="h-5 w-5" />
            <span>Medicines</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('add')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
              screen === 'add'
                ? 'bg-[#A6173E] text-white'
                : 'bg-[#C81E4B] text-white'
            }`}
          >
            <Plus className="h-5 w-5" />
            <span>Add</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
