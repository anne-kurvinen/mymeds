'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  FileText,
  PackageCheck,
  Plus,
  Trash2,
} from 'lucide-react';
import { openPdfLocally } from '@/lib/clientStore';
import {
  formatFrequencyLabel,
  formatShortDate,
  getComputedNextPickupDate,
} from '@/lib/reminders';
import type {
  FrequencyType,
  Medicine,
  PickupLog,
  TimeOfDayCategory,
} from '@/lib/types';

interface MedicineDetailScreenProps {
  medicine: Medicine;
  pickupLogs: PickupLog[];
  onBack: () => void;
  onUpdateMedicine: (updated: Medicine) => void;
  onMarkPickedUp: (medicineId: string) => Promise<void>;
  onDeleteMedicine: (medicineId: string) => void;
}

const FREQUENCY_OPTIONS: Array<{ value: FrequencyType; label: string }> = [
  { value: 'fixed_times', label: 'Daily at fixed times' },
  { value: 'every_n_days', label: 'Every N days' },
  { value: 'with_meals', label: 'With meals (no fixed time)' },
  { value: 'as_needed', label: 'As needed' },
];

const TOD_OPTIONS: TimeOfDayCategory[] = ['Morning', 'Evening', 'Not stated'];

export default function MedicineDetailScreen({
  medicine,
  pickupLogs,
  onBack,
  onUpdateMedicine,
  onMarkPickedUp,
  onDeleteMedicine,
}: MedicineDetailScreenProps) {
  const nextPickupDate = getComputedNextPickupDate(medicine, pickupLogs);
  const medPickups = pickupLogs
    .filter((p) => p.medicineId === medicine.id)
    .sort((a, b) => b.pickedUpDate.localeCompare(a.pickedUpDate));

  const [name, setName] = useState(medicine.name);
  const [strength, setStrength] = useState(medicine.strength);
  const [doseText, setDoseText] = useState(medicine.doseText);
  const [frequencyType, setFrequencyType] = useState<FrequencyType>(medicine.frequencyType);
  const [intervalDays, setIntervalDays] = useState<string>(
    medicine.intervalDays ? String(medicine.intervalDays) : ''
  );
  const [timesOfDay, setTimesOfDay] = useState<string[]>(medicine.timesOfDay);
  const [newTime, setNewTime] = useState('08:00');
  const [timeOfDayCategory, setTimeOfDayCategory] = useState<TimeOfDayCategory>(
    medicine.timeOfDayCategory
  );
  const [pickupsLeft, setPickupsLeft] = useState<string>(
    medicine.pickupsLeft !== null ? String(medicine.pickupsLeft) : ''
  );
  const [pickupIntervalDays, setPickupIntervalDays] = useState<string>(
    String(medicine.pickupIntervalDays || 90)
  );
  const [manualNextPickup, setManualNextPickup] = useState<string>(
    medicine.nextPickupDate || ''
  );
  const [prescriptionExpiryDate, setPrescriptionExpiryDate] = useState<string>(
    medicine.prescriptionExpiryDate || ''
  );
  const [renewalDate, setRenewalDate] = useState<string>(medicine.renewalDate || '');
  const [notes, setNotes] = useState<string>(medicine.notes || '');
  const [showInDoseList, setShowInDoseList] = useState<boolean>(
    medicine.showInDoseList !== false
  );

  const [savedMsg, setSavedMsg] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function addTime() {
    if (!/^\d{2}:\d{2}$/.test(newTime)) return;
    setTimesOfDay((prev) => Array.from(new Set([...prev, newTime])).sort());
  }

  function removeTime(t: string) {
    setTimesOfDay((prev) => prev.filter((item) => item !== t));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onUpdateMedicine({
      ...medicine,
      name: name.trim() || medicine.name,
      strength: strength.trim(),
      doseText: doseText.trim(),
      frequencyType,
      intervalDays:
        frequencyType === 'every_n_days' && intervalDays
          ? Math.max(1, Math.round(Number(intervalDays)))
          : null,
      timesOfDay: frequencyType === 'fixed_times' ? timesOfDay : [],
      timeOfDayCategory,
      pickupsLeft:
        pickupsLeft === '' ? null : Math.max(0, Math.round(Number(pickupsLeft))),
      pickupIntervalDays: Number(pickupIntervalDays) > 0 ? Math.round(Number(pickupIntervalDays)) : 90,
      nextPickupDate: manualNextPickup || null,
      prescriptionExpiryDate: prescriptionExpiryDate || null,
      renewalDate: renewalDate || null,
      notes: notes.trim(),
      showInDoseList,
      updatedAt: new Date().toISOString(),
    });

    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  }

  async function handlePickupClick() {
    await onMarkPickedUp(medicine.id);
    if (medicine.pickupsLeft !== null) {
      setPickupsLeft(String(Math.max(0, medicine.pickupsLeft - 1)));
    }
  }

  async function handleOpenPdf() {
    if (!medicine.pdfId) return;
    setPdfNotice(null);
    const opened = await openPdfLocally(medicine.pdfId);
    if (!opened) {
      setPdfNotice('PDF file is not stored in this browser.');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[#666066] hover:bg-[#FDECE7] hover:text-[#1F1D20]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <span className="text-xs font-semibold text-[#666066]">Medicine detail</span>
      </div>

      {/* Pickup Countdown Summary + Saved PDF */}
      <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-xl font-bold text-[#1F1D20]">
              {medicine.name}
              {medicine.strength && (
                <span className="ml-1.5 font-normal text-[#666066]">
                  {medicine.strength}
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-[#1F1D20]">
              {medicine.doseText || 'Dose not stated'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#666066]">
              <span>
                Frequency:{' '}
                <strong className="text-[#1F1D20]">{formatFrequencyLabel(medicine)}</strong>
              </span>
              <span>
                Pickups left:{' '}
                <strong className="text-[#1F1D20]">
                  {medicine.pickupsLeft !== null ? medicine.pickupsLeft : 'Not stated'}
                </strong>
              </span>
              <span>
                Next pickup:{' '}
                <strong className="text-[#1F1D20]">{formatShortDate(nextPickupDate)}</strong>
              </span>
            </div>
          </div>

          {(medicine.pickupsLeft === null || medicine.pickupsLeft > 0) && (
            <button
              type="button"
              onClick={handlePickupClick}
              className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#C81E4B] px-4 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
            >
              <PackageCheck className="h-4 w-4" />
              Mark picked up
            </button>
          )}
        </div>

        {/* Saved Prescription PDF (stored locally in IndexedDB) */}
        {medicine.pdfId && (
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F8] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs text-[#1F1D20]">
                <FileText className="h-4 w-4 shrink-0 text-[#C81E4B]" />
                <span className="truncate font-medium">
                  {medicine.pdfFilename || 'Prescription.pdf'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenPdf}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#EAE5E3] bg-white px-3 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
              >
                Open PDF
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
            {pdfNotice && <p className="text-xs text-[#D97706]">{pdfNotice}</p>}
          </div>
        )}
      </div>

      {/* Editable Medicine Fields */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-3xl border border-[#EAE5E3] bg-white p-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#666066]">
            Details
          </h3>
          {savedMsg && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
              <Check className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Strength</span>
            <input
              type="text"
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#666066]">
            Dose text (stored exactly as written)
          </span>
          <input
            type="text"
            value={doseText}
            onChange={(e) => setDoseText(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Frequency</span>
            <select
              value={frequencyType}
              onChange={(e) => setFrequencyType(e.target.value as FrequencyType)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm outline-none focus:border-[#C81E4B]"
            >
              {FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Time of day</span>
            <select
              value={timeOfDayCategory}
              onChange={(e) => setTimeOfDayCategory(e.target.value as TimeOfDayCategory)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm outline-none focus:border-[#C81E4B]"
            >
              {TOD_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>

        {frequencyType === 'every_n_days' && (
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Interval (days)</span>
            <input
              type="number"
              min={1}
              value={intervalDays}
              onChange={(e) => setIntervalDays(e.target.value)}
              className="mt-1 min-h-[44px] w-40 rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
        )}

        {frequencyType === 'fixed_times' && (
          <div>
            <span className="text-xs font-medium text-[#666066]">Times (optional)</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {timesOfDay.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECE7] px-3 py-1 text-xs font-semibold text-[#1F1D20]"
                >
                  {t}
                  <button
                    type="button"
                    onClick={() => removeTime(t)}
                    className="text-[#666066] hover:text-[#DC2626]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
              />
              <button
                type="button"
                onClick={addTime}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-3.5 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add time
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Pickups left</span>
            <input
              type="number"
              min={0}
              value={pickupsLeft}
              onChange={(e) => setPickupsLeft(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">
              Days between pickups
            </span>
            <input
              type="number"
              min={1}
              value={pickupIntervalDays}
              onChange={(e) => setPickupIntervalDays(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">
              Next pickup date
            </span>
            <input
              type="date"
              value={manualNextPickup}
              onChange={(e) => setManualNextPickup(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">
              Prescription expiry date
            </span>
            <input
              type="date"
              value={prescriptionExpiryDate}
              onChange={(e) => setPrescriptionExpiryDate(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#666066]">Renewal date</span>
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] px-3 text-sm outline-none focus:border-[#C81E4B]"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#666066]">Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#EAE5E3] p-3 text-sm outline-none focus:border-[#C81E4B]"
          />
        </label>

        <label className="flex min-h-[44px] items-center gap-2.5 text-sm text-[#1F1D20]">
          <input
            type="checkbox"
            checked={showInDoseList}
            onChange={(e) => setShowInDoseList(e.target.checked)}
            className="h-4 w-4 accent-[#C81E4B]"
          />
          <span>Show in Today&apos;s &ldquo;Medicines &amp; doses&rdquo; list</span>
        </label>

        <button
          type="submit"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E]"
        >
          <Check className="h-4 w-4" />
          Save changes
        </button>
      </form>

      {/* Pickup History */}
      <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#666066]">
          Pickup history
        </h3>
        {medPickups.length === 0 ? (
          <p className="mt-2 text-sm text-[#666066]">No pickups marked yet.</p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#EFEAE8] text-sm">
            {medPickups.slice(0, 8).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span className="text-[#1F1D20]">Picked up</span>
                <span className="text-[#666066]">{formatShortDate(p.pickedUpDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Delete */}
      <div>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-white text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="h-4 w-4" />
            Delete medicine
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onDeleteMedicine(medicine.id)}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#DC2626] text-sm font-semibold text-white"
            >
              Confirm delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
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
