'use client';

import React from 'react';
import {
  ChevronRight,
  Clock,
  FileUp,
  PackageCheck,
  RefreshCw,
} from 'lucide-react';
import {
  formatFrequencyLabel,
  formatWeekdayDate,
  getCoreReminders,
  getLocalDateString,
} from '@/lib/reminders';
import type { Medicine, PickupLog } from '@/lib/types';

interface TodayScreenProps {
  medicines: Medicine[];
  pickupLogs: PickupLog[];
  onMarkPickedUp: (medicineId: string) => Promise<void>;
  onOpenAdd: () => void;
  onSelectMedicine: (medicineId: string) => void;
  onLoadSampleData: () => Promise<void>;
}

export default function TodayScreen({
  medicines,
  pickupLogs,
  onMarkPickedUp,
  onOpenAdd,
  onSelectMedicine,
  onLoadSampleData,
}: TodayScreenProps) {
  const now = new Date();
  const todayStr = getLocalDateString(now);

  if (medicines.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="rounded-3xl border border-[#EAE5E3] bg-white p-6 text-center sm:p-8">
          <h2 className="text-xl font-bold text-[#1F1D20]">No medicines added yet</h2>
          <p className="mt-2 text-sm text-[#666066]">
            Upload a prescription PDF to track your medicines, pharmacy pickups, and prescription renewals.
          </p>
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={onOpenAdd}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
            >
              <FileUp className="h-4 w-4" />
              Add prescription PDF
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-4 text-sm font-medium text-[#1F1D20] transition hover:bg-[#FDECE7]"
            >
              Load 5 sample medicines
            </button>
          </div>
        </div>
      </div>
    );
  }

  const reminders = getCoreReminders(medicines, pickupLogs, todayStr);
  const overdueReminders = reminders.filter((r) => r.urgency === 'overdue');
  const dueSoonReminders = reminders.filter((r) => r.urgency === 'due_soon');

  const sortedMedicines = [...medicines].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-sm text-[#666066]">{formatWeekdayDate(todayStr)}</p>
        <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-[#1F1D20]">Today</h2>
      </div>

      {/* CORE FEATURE FIRST: Pickup & Renewal Reminders (Overdue Red -> Due within 14 days Amber) */}
      <section aria-label="Pickups and renewals" className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#666066]">
          Pickups &amp; renewals
        </h3>

        {reminders.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE5E3] bg-white px-4 py-3.5 text-sm text-[#666066]">
            No pickups or prescription renewals due in the next 14 days.
          </div>
        ) : (
          <div className="space-y-2.5">
            {[...overdueReminders, ...dueSoonReminders].map((item) => {
              const isOverdue = item.urgency === 'overdue';
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    isOverdue
                      ? 'border-[#FECACA] bg-[#FEF2F2]'
                      : 'border-[#FDE68A] bg-[#FFFBEB]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectMedicine(item.medicine.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isOverdue
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {item.kind === 'pickup' ? (
                          <PackageCheck className="h-3.5 w-3.5" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        {item.headline}
                      </span>
                    </div>
                    <p className="mt-1.5 text-base font-semibold text-[#1F1D20]">
                      {item.medicine.name}
                      {item.medicine.strength && (
                        <span className="ml-1.5 font-normal text-[#666066]">
                          {item.medicine.strength}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-[#666066]">{item.detail}</p>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.kind === 'pickup' ? (
                      <button
                        type="button"
                        onClick={() => onMarkPickedUp(item.medicine.id)}
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#C81E4B] px-4 text-sm font-semibold text-white transition hover:bg-[#A6173E] sm:w-auto"
                      >
                        <PackageCheck className="h-4 w-4" />
                        Mark picked up
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectMedicine(item.medicine.id)}
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#EAE5E3] bg-white px-4 text-sm font-semibold text-[#1F1D20] transition hover:bg-[#FAF8F8] sm:w-auto"
                      >
                        View prescription
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean overview list of all medicines and their exact doses (no Take buttons) */}
      <section aria-label="Medicines and doses" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#666066]">
            Medicines &amp; doses
          </h3>
          <span className="text-xs text-[#666066]">
            {sortedMedicines.length} medicine{sortedMedicines.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#EAE5E3] bg-white divide-y divide-[#EFEAE8]">
          {sortedMedicines.map((med) => (
            <button
              key={med.id}
              type="button"
              onClick={() => onSelectMedicine(med.id)}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FDECE7]/40"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold text-[#1F1D20] sm:text-base">
                    {med.name}
                  </span>
                  {med.strength && (
                    <span className="text-xs text-[#666066] sm:text-sm">
                      {med.strength}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-[#1F1D20]/90">
                  {med.doseText || 'Dose not stated'}
                </p>
                {(med.timesOfDay.length > 0 ||
                  med.frequencyType === 'every_n_days' ||
                  med.timeOfDayCategory !== 'Not stated') && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#666066]">
                    {med.timesOfDay.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECE7] px-2 py-0.5 font-medium text-[#1F1D20]">
                        <Clock className="h-3 w-3" />
                        {med.timesOfDay.join(', ')}
                      </span>
                    )}
                    {med.frequencyType === 'every_n_days' && (
                      <span>{formatFrequencyLabel(med)}</span>
                    )}
                    {med.timeOfDayCategory !== 'Not stated' && (
                      <span>{med.timeOfDayCategory}</span>
                    )}
                  </div>
                )}
              </div>

              <ChevronRight className="h-4 w-4 shrink-0 text-[#9A949A]" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
