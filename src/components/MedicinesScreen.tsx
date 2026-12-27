'use client';

import React from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import {
  daysBetween,
  formatShortDate,
  getComputedNextPickupDate,
  getLocalDateString,
} from '@/lib/reminders';
import type { Medicine, PickupLog } from '@/lib/types';

interface MedicinesScreenProps {
  medicines: Medicine[];
  pickupLogs: PickupLog[];
  onSelectMedicine: (medicineId: string) => void;
  onOpenAdd: () => void;
}

export default function MedicinesScreen({
  medicines,
  pickupLogs,
  onSelectMedicine,
  onOpenAdd,
}: MedicinesScreenProps) {
  const todayStr = getLocalDateString();
  const sorted = [...medicines].sort((a, b) => a.name.localeCompare(b.name));

  function getRenewalBadgeColor(renewalDate: string | null): string {
    if (!renewalDate) return 'text-[#666066]';
    const diff = daysBetween(todayStr, renewalDate);
    if (diff < 0) return 'font-semibold text-[#DC2626]';
    if (diff <= 14) return 'font-semibold text-[#D97706]';
    return 'text-[#1F1D20]';
  }

  function getPickupsColor(pickupsLeft: number | null): string {
    if (pickupsLeft === null) return 'text-[#666066]';
    if (pickupsLeft === 0) return 'font-semibold text-[#DC2626]';
    if (pickupsLeft === 1) return 'font-semibold text-[#D97706]';
    return 'font-medium text-[#1F1D20]';
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1F1D20]">Medicines</h2>
          <p className="mt-0.5 text-sm text-[#666066]">
            {sorted.length} medicine{sorted.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C81E4B] px-4 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
        >
          <Plus className="h-4 w-4" />
          Add prescription
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-3xl border border-[#EAE5E3] bg-white p-6 text-center">
          <p className="text-sm font-medium text-[#1F1D20]">No medicines saved yet.</p>
          <p className="mt-1 text-xs text-[#666066]">
            Upload a prescription PDF to populate your medicine list.
          </p>
        </div>
      ) : (
        <>
          {/* DESKTOP TABLE (md+): Exact 5 columns in exact order */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#EAE5E3] bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAE5E3] bg-[#FAF8F8] text-xs font-semibold uppercase tracking-wider text-[#666066]">
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Dose</th>
                  <th className="px-4 py-3">Time of day</th>
                  <th className="px-4 py-3">Pickups left</th>
                  <th className="px-4 py-3">Renewal date</th>
                  <th className="w-8 px-2 py-3" aria-label="Details" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE8]">
                {sorted.map((med) => {
                  const nextPickup = getComputedNextPickupDate(med, pickupLogs);
                  const renewalDisplay = med.renewalDate || med.prescriptionExpiryDate;

                  return (
                    <tr
                      key={med.id}
                      onClick={() => onSelectMedicine(med.id)}
                      className="cursor-pointer transition hover:bg-[#FDECE7]/40"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <span className="font-semibold text-[#1F1D20]">{med.name}</span>
                        {med.strength && (
                          <span className="ml-1.5 text-[#666066]">{med.strength}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[#1F1D20]">
                        {med.doseText || '—'}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[#666066]">
                        {med.timeOfDayCategory}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className={getPickupsColor(med.pickupsLeft)}>
                          {med.pickupsLeft !== null ? med.pickupsLeft : 'Not stated'}
                        </div>
                        {nextPickup && (
                          <div className="mt-0.5 text-xs text-[#666066]">
                            Next: {formatShortDate(nextPickup)}
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3.5 align-top ${getRenewalBadgeColor(
                          renewalDisplay
                        )}`}
                      >
                        {formatShortDate(renewalDisplay)}
                      </td>
                      <td className="px-2 py-3.5 align-middle text-[#9A949A]">
                        <ChevronRight className="h-4 w-4" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS (< md): Exact same 5 fields in exact same order */}
          <div className="space-y-3 md:hidden">
            {sorted.map((med) => {
              const nextPickup = getComputedNextPickupDate(med, pickupLogs);
              const renewalDisplay = med.renewalDate || med.prescriptionExpiryDate;

              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => onSelectMedicine(med.id)}
                  className="block w-full rounded-2xl border border-[#EAE5E3] bg-white p-4 text-left transition hover:border-[#C81E4B]/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#666066]">
                        Medicine
                      </p>
                      <p className="text-base font-semibold text-[#1F1D20]">
                        {med.name}
                        {med.strength && (
                          <span className="ml-1.5 font-normal text-[#666066]">
                            {med.strength}
                          </span>
                        )}
                      </p>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#9A949A]" />
                  </div>

                  <dl className="mt-3 space-y-2 border-t border-[#F2ECEA] pt-3 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[#666066]">Dose</dt>
                      <dd className="text-right font-medium text-[#1F1D20]">
                        {med.doseText || '—'}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[#666066]">Time of day</dt>
                      <dd className="text-right text-[#1F1D20]">{med.timeOfDayCategory}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[#666066]">Pickups left</dt>
                      <dd className="text-right">
                        <span className={getPickupsColor(med.pickupsLeft)}>
                          {med.pickupsLeft !== null ? med.pickupsLeft : 'Not stated'}
                        </span>
                        {nextPickup && (
                          <span className="block text-xs text-[#666066]">
                            Next: {formatShortDate(nextPickup)}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[#666066]">Renewal date</dt>
                      <dd className={`text-right ${getRenewalBadgeColor(renewalDisplay)}`}>
                        {formatShortDate(renewalDisplay)}
                      </dd>
                    </div>
                  </dl>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
