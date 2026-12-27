'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, LogIn, Pill, Plus, Settings, User } from 'lucide-react';
import {
  buildSampleData,
  clearAllLocalPdfs,
  generateId,
  getEmptyStore,
  loadActiveLocalUser,
  loadLocalStore,
  saveLocalStore,
  signOutLocalAccount,
  type LocalUser,
} from '@/lib/clientStore';
import { addDays, getCoreReminders, getLocalDateString } from '@/lib/reminders';
import type { LocalStoreState, Medicine, PickupLog } from '@/lib/types';
import AddPrescriptionScreen from './AddPrescriptionScreen';
import AuthModal from './AuthModal';
import MedicineDetailScreen from './MedicineDetailScreen';
import MedicinesScreen from './MedicinesScreen';
import SettingsScreen from './SettingsScreen';
import TodayScreen from './TodayScreen';

type Screen = 'today' | 'medicines' | 'add' | 'detail' | 'settings';

export default function MyMedsApp() {
  const [hydrated, setHydrated] = useState(false);
  const [store, setStore] = useState<LocalStoreState>(getEmptyStore);
  const [screen, setScreen] = useState<Screen>('today');
  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [user, setUser] = useState<LocalUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  useEffect(() => {
    setStore(loadLocalStore());
    setUser(loadActiveLocalUser());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveLocalStore(store);
  }, [store, hydrated]);

  function handleSaveNewMedicines(newMeds: Medicine[]) {
    setStore((prev) => ({
      ...prev,
      medicines: [...prev.medicines, ...newMeds],
    }));
    setScreen('today');
    showToast(
      `Saved ${newMeds.length} medicine${newMeds.length === 1 ? '' : 's'}`
    );
  }

  function handleUpdateMedicine(updated: Medicine) {
    setStore((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) => (m.id === updated.id ? updated : m)),
    }));
  }

  function handleDeleteMedicine(medicineId: string) {
    setStore((prev) => ({
      ...prev,
      medicines: prev.medicines.filter((m) => m.id !== medicineId),
      pickupLogs: prev.pickupLogs.filter((p) => p.medicineId !== medicineId),
    }));
    setSelectedMedId(null);
    setScreen('medicines');
    showToast('Medicine deleted');
  }

  async function handleMarkPickedUp(medicineId: string) {
    const todayStr = getLocalDateString();
    const nowIso = new Date().toISOString();

    setStore((prev) => {
      const target = prev.medicines.find((m) => m.id === medicineId);
      if (!target) return prev;

      const nextPickupsLeft =
        target.pickupsLeft !== null ? Math.max(0, target.pickupsLeft - 1) : null;
      const interval = target.pickupIntervalDays > 0 ? target.pickupIntervalDays : 90;
      const nextPickupDate =
        nextPickupsLeft !== null && nextPickupsLeft <= 0
          ? null
          : addDays(todayStr, interval);

      const newLog: PickupLog = {
        id: generateId('pick'),
        medicineId,
        pickedUpDate: todayStr,
        createdAt: nowIso,
      };

      return {
        ...prev,
        medicines: prev.medicines.map((m) =>
          m.id === medicineId
            ? {
                ...m,
                pickupsLeft: nextPickupsLeft,
                nextPickupDate,
                updatedAt: nowIso,
              }
            : m
        ),
        pickupLogs: [...prev.pickupLogs, newLog],
      };
    });

    showToast('Pickup marked — pickups left updated');
  }

  async function handleLoadSampleData() {
    const sample = buildSampleData();
    setStore((prev) => ({
      ...prev,
      medicines: [...prev.medicines, ...sample.medicines],
      pickupLogs: [...prev.pickupLogs, ...sample.pickupLogs],
    }));
    setScreen('today');
    showToast('Added 5 sample medicines');
  }

  function handleImportBackup(imported: LocalStoreState) {
    setStore({
      version: 1,
      medicines: imported.medicines,
      pickupLogs: imported.pickupLogs,
    });
    setScreen('today');
    showToast(`Imported ${imported.medicines.length} medicines`);
  }

  async function handleClearAll() {
    await clearAllLocalPdfs();
    setStore(getEmptyStore());
    setSelectedMedId(null);
    setScreen('today');
    showToast('All local data cleared');
  }

  function handleAuthenticated(nextUser: LocalUser) {
    setUser(nextUser);
    showToast(`Signed in as ${nextUser.email}`);
  }

  function handleSignOut() {
    signOutLocalAccount();
    setUser(null);
    showToast('Signed out');
  }

  function openMedicineDetail(medId: string) {
    setSelectedMedId(medId);
    setScreen('detail');
  }

  const todayStr = getLocalDateString();
  const reminders = getCoreReminders(store.medicines, store.pickupLogs, todayStr);
  const overdueCount = reminders.filter((r) => r.urgency === 'overdue').length;
  const selectedMed = selectedMedId
    ? store.medicines.find((m) => m.id === selectedMedId) || null
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F8]">
      {/* Top Bar */}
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
              <span className="text-xs font-normal text-[#666066]">
                ({store.medicines.length})
              </span>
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

            {user ? (
              <button
                type="button"
                onClick={() => setScreen('settings')}
                className="ml-1 inline-flex min-h-[44px] max-w-[180px] items-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-3 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
                title={`Signed in as ${user.email}`}
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#C81E4B]" />
                <span className="truncate">{user.email}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-white px-3.5 text-sm font-semibold text-[#1F1D20] transition hover:bg-[#FDECE7] hover:text-[#C81E4B]"
              >
                <LogIn className="h-4 w-4" />
                Sign in
              </button>
            )}
          </nav>

          {/* Mobile Right Actions: Sign in + Settings */}
          <div className="flex items-center gap-1.5 md:hidden">
            {user ? (
              <button
                type="button"
                onClick={() => setScreen('settings')}
                className="inline-flex min-h-[44px] max-w-[130px] items-center gap-1 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-2.5 text-xs font-semibold text-[#1F1D20]"
                aria-label="Account"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#C81E4B]" />
                <span className="truncate">{user.email.split('@')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-white px-3 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7] hover:text-[#C81E4B]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            )}

            <button
              type="button"
              onClick={() => setScreen('settings')}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
                screen === 'settings'
                  ? 'bg-[#FDECE7] text-[#C81E4B]'
                  : 'text-[#666066] hover:bg-[#FAF8F8]'
              }`}
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-12">
        {!hydrated ? (
          <div className="space-y-3 py-6">
            <div className="h-20 animate-pulse rounded-2xl bg-[#EFEAE8]" />
            <div className="h-40 animate-pulse rounded-2xl bg-[#EFEAE8]/70" />
          </div>
        ) : (
          <>
            {screen === 'today' && (
              <TodayScreen
                medicines={store.medicines}
                pickupLogs={store.pickupLogs}
                onMarkPickedUp={handleMarkPickedUp}
                onOpenAdd={() => setScreen('add')}
                onSelectMedicine={openMedicineDetail}
                onLoadSampleData={handleLoadSampleData}
              />
            )}

            {screen === 'add' && (
              <AddPrescriptionScreen
                onSaveMedicines={handleSaveNewMedicines}
                onCancel={() => setScreen('today')}
              />
            )}

            {screen === 'medicines' && (
              <MedicinesScreen
                medicines={store.medicines}
                pickupLogs={store.pickupLogs}
                onSelectMedicine={openMedicineDetail}
                onOpenAdd={() => setScreen('add')}
              />
            )}

            {screen === 'detail' && selectedMed && (
              <MedicineDetailScreen
                key={selectedMed.id}
                medicine={selectedMed}
                pickupLogs={store.pickupLogs}
                onBack={() => setScreen('medicines')}
                onUpdateMedicine={handleUpdateMedicine}
                onMarkPickedUp={handleMarkPickedUp}
                onDeleteMedicine={handleDeleteMedicine}
              />
            )}

            {screen === 'settings' && (
              <SettingsScreen
                store={store}
                user={user}
                onOpenAuth={() => setAuthModalOpen(true)}
                onSignOut={handleSignOut}
                onLoadSampleData={handleLoadSampleData}
                onImportBackup={handleImportBackup}
                onClearAll={handleClearAll}
              />
            )}
          </>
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

      {/* Mobile Bottom Navigation: 3 tabs — Today, Medicines, Add */}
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
      {/* Optional Sign in / Sign up modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
