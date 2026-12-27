'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ExtractedMedicineCandidate,
  FrequencyType,
  TimeOfDayCategory,
} from '@/lib/types';

interface AddPrescriptionScreenProps {
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

const FREQUENCY_OPTIONS: Array<{ value: FrequencyType; label: string }> = [
  { value: 'fixed_times', label: 'Daily at fixed times' },
  { value: 'every_n_days', label: 'Every N days' },
  { value: 'with_meals', label: 'With meals (no fixed time)' },
  { value: 'as_needed', label: 'As needed' },
];

const TOD_OPTIONS: TimeOfDayCategory[] = ['Morning', 'Evening', 'Not stated'];

function createBlankCandidate(): ExtractedMedicineCandidate {
  return {
    tempId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    strength: '',
    doseText: '',
    frequencyType: '',
    intervalDays: null,
    timesOfDay: [],
    timeOfDayCategory: '',
    pickupsLeft: null,
    expiryDate: null,
    renewalDate: null,
    notes: '',
    confidence: {
      name: 0,
      strength: 0,
      doseText: 0,
      frequencyType: 0,
      intervalDays: 0,
      timesOfDay: 0,
      timeOfDayCategory: 0,
      pickupsLeft: 0,
      expiryDate: 0,
    },
  };
}

export default function AddPrescriptionScreen({
  onSaved,
  onCancel,
}: AddPrescriptionScreenProps) {
  const [step, setStep] = useState<'upload' | 'confirm'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfId, setPdfId] = useState<string | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<ExtractedMedicineCandidate[]>([]);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [timeInputs, setTimeInputs] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are supported in version 1.');
      return;
    }
    setSelectedFile(file);
  }

  async function handleUploadPdf() {
    if (!selectedFile) return;
    setError(null);
    setAiWarning(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await fetch('/api/parse-prescription', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        pdfId?: string;
        pdfFilename?: string;
        medicines?: ExtractedMedicineCandidate[];
        aiWarning?: string;
        error?: string;
      };

      if (!res.ok || !data.medicines) {
        setError(data.error || 'Could not read PDF prescription.');
        return;
      }

      setPdfId(data.pdfId || null);
      setPdfFilename(data.pdfFilename || selectedFile.name);
      setCandidates(data.medicines);
      setAiWarning(data.aiWarning || null);
      setStep('confirm');
    } catch {
      setError('Network error while uploading PDF.');
    } finally {
      setIsUploading(false);
    }
  }

  function handleManualEntry() {
    setPdfId(null);
    setPdfFilename(null);
    setAiWarning(null);
    setCandidates([createBlankCandidate()]);
    setStep('confirm');
  }

  function updateCandidate(
    tempId: string,
    patch: Partial<ExtractedMedicineCandidate>
  ) {
    setCandidates((prev) =>
      prev.map((c) => (c.tempId === tempId ? { ...c, ...patch } : c))
    );
  }

  function addTimeToCandidate(tempId: string) {
    const val = (timeInputs[tempId] || '08:00').trim();
    if (!/^\d{2}:\d{2}$/.test(val)) return;
    setCandidates((prev) =>
      prev.map((c) =>
        c.tempId === tempId
          ? { ...c, timesOfDay: Array.from(new Set([...c.timesOfDay, val])).sort() }
          : c
      )
    );
  }

  function removeTimeFromCandidate(tempId: string, time: string) {
    setCandidates((prev) =>
      prev.map((c) =>
        c.tempId === tempId
          ? { ...c, timesOfDay: c.timesOfDay.filter((t) => t !== time) }
          : c
      )
    );
  }

  async function handleConfirmSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const valid = candidates.filter((c) => c.name.trim().length > 0);
    if (valid.length === 0) {
      setError('Please enter at least one medicine name before saving.');
      return;
    }

    for (const med of valid) {
      if (!med.frequencyType) {
        setError(`Please select a frequency for "${med.name}".`);
        return;
      }
      if (med.frequencyType === 'fixed_times' && med.timesOfDay.length === 0) {
        setError(`Please add at least one time for "${med.name}", or change its frequency.`);
        return;
      }
      if (med.frequencyType === 'every_n_days' && (!med.intervalDays || med.intervalDays < 1)) {
        setError(`Please enter the interval in days for "${med.name}".`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/medicines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfId,
          medicines: valid.map((c) => ({
            name: c.name.trim(),
            strength: c.strength.trim(),
            doseText: c.doseText.trim(),
            frequencyType: c.frequencyType || 'fixed_times',
            intervalDays: c.frequencyType === 'every_n_days' ? c.intervalDays : null,
            timesOfDay: c.frequencyType === 'fixed_times' ? c.timesOfDay : [],
            timeOfDayCategory: c.timeOfDayCategory || 'Not stated',
            pickupsLeft: c.pickupsLeft,
            prescriptionExpiryDate: c.expiryDate || null,
            renewalDate: c.renewalDate || c.expiryDate || null,
            notes: c.notes.trim(),
            pdfId,
          })),
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not save medicines.');
        return;
      }

      await onSaved();
    } catch {
      setError('Network error while saving medicines.');
    } finally {
      setIsSaving(false);
    }
  }

  function needsReview(score: number, isEmpty: boolean) {
    return isEmpty || score < 0.7;
  }

  function inputBorder(flagged: boolean) {
    return flagged
      ? 'border-[#F59E0B] bg-[#FFFBEB] focus:border-[#D97706]'
      : 'border-[#EAE5E3] bg-white focus:border-[#C81E4B]';
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={step === 'confirm' ? () => setStep('upload') : onCancel}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[#666066] hover:bg-[#FDECE7] hover:text-[#1F1D20]"
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 'confirm' ? 'Back to upload' : 'Back'}
        </button>
        <span className="text-xs font-semibold text-[#666066]">
          {step === 'upload' ? 'Step 1 of 2 · Upload PDF' : 'Step 2 of 2 · Confirm'}
        </span>
      </div>

      {step === 'upload' ? (
        <div className="space-y-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1F1D20]">
              Add prescription
            </h2>
            <p className="mt-1 text-sm text-[#666066]">
              Upload a prescription PDF. The AI reads it and proposes your medicines for you to confirm before saving.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          <div className="rounded-3xl border border-[#EAE5E3] bg-white p-5 sm:p-6">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFilePicked}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[150px] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#D6CECC] bg-[#FAF8F8] p-6 text-center transition hover:border-[#C81E4B] hover:bg-[#FDECE7]/40"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECE7] text-[#C81E4B]">
                <FileUp className="h-6 w-6" />
              </div>
              {selectedFile ? (
                <>
                  <p className="text-sm font-semibold text-[#1F1D20]">{selectedFile.name}</p>
                  <p className="text-xs text-[#666066]">
                    {(selectedFile.size / 1024).toFixed(0)} KB · Tap to choose a different PDF
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#1F1D20]">
                    Choose prescription PDF
                  </p>
                  <p className="text-xs text-[#666066]">PDF files only (max 15 MB)</p>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!selectedFile || isUploading}
              onClick={handleUploadPdf}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E] disabled:opacity-40"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reading PDF with AI…
                </>
              ) : (
                'Read prescription PDF'
              )}
            </button>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={handleManualEntry}
              className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-[#666066] underline-offset-4 hover:text-[#1F1D20] hover:underline"
            >
              Or enter a medicine manually without a PDF
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConfirmSave} className="space-y-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1F1D20]">
              Confirm medicines
            </h2>
            <p className="mt-1 text-sm text-[#666066]">
              Review and correct any highlighted fields before saving. Nothing is saved until you confirm.
            </p>
          </div>

          {/* Mandatory medical disclaimer */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#EAE5E3] bg-[#FDECE7]/60 px-4 py-3 text-sm font-medium text-[#1F1D20]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C81E4B]" />
            <p>This app does not replace advice from your doctor or pharmacist.</p>
          </div>

          {pdfFilename && (
            <div className="flex items-center gap-2 rounded-xl border border-[#EAE5E3] bg-white px-3.5 py-2.5 text-xs text-[#666066]">
              <FileText className="h-4 w-4 text-[#C81E4B]" />
              <span>
                Attached PDF: <strong className="text-[#1F1D20]">{pdfFilename}</strong> (visible only to your account)
              </span>
            </div>
          )}

          {aiWarning && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
              {aiWarning}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          <div className="space-y-4">
            {candidates.map((cand, idx) => {
              const nameFlag = needsReview(cand.confidence.name, !cand.name.trim());
              const doseFlag = needsReview(cand.confidence.doseText, !cand.doseText.trim());
              const freqFlag = needsReview(cand.confidence.frequencyType, !cand.frequencyType);
              const pickupsFlag = needsReview(
                cand.confidence.pickupsLeft,
                cand.pickupsLeft === null
              );
              const expiryFlag = needsReview(cand.confidence.expiryDate, !cand.expiryDate);
              const timesFlag =
                cand.frequencyType === 'fixed_times' &&
                needsReview(cand.confidence.timesOfDay, cand.timesOfDay.length === 0);

              return (
                <div
                  key={cand.tempId}
                  className="space-y-4 rounded-3xl border border-[#EAE5E3] bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#1F1D20]">
                      Medicine {idx + 1}
                    </h3>
                    {candidates.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCandidates((prev) =>
                            prev.filter((c) => c.tempId !== cand.tempId)
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#666066] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Medicine name *
                        {nameFlag && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <input
                        type="text"
                        required
                        value={cand.name}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, { name: e.target.value })
                        }
                        placeholder="e.g. Metformin"
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(nameFlag)}`}
                      />
                    </label>

                    <label className="block">
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Strength
                        {needsReview(cand.confidence.strength, !cand.strength.trim()) && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <input
                        type="text"
                        value={cand.strength}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, { strength: e.target.value })
                        }
                        placeholder="e.g. 500 mg"
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(
                          needsReview(cand.confidence.strength, !cand.strength.trim())
                        )}`}
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                      Dose (copied exactly as written)
                      {doseFlag && (
                        <span className="font-semibold text-[#D97706]">Check</span>
                      )}
                    </span>
                    <input
                      type="text"
                      value={cand.doseText}
                      onChange={(e) =>
                        updateCandidate(cand.tempId, { doseText: e.target.value })
                      }
                      placeholder='e.g. "0.75 tablet / day" or "24-28 units at meals"'
                      className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(doseFlag)}`}
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Frequency *
                        {freqFlag && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <select
                        value={cand.frequencyType}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            frequencyType: e.target.value as FrequencyType | '',
                          })
                        }
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(freqFlag)}`}
                      >
                        <option value="">Select frequency…</option>
                        {FREQUENCY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Time of day
                        {needsReview(cand.confidence.timeOfDayCategory, !cand.timeOfDayCategory) && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <select
                        value={cand.timeOfDayCategory}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            timeOfDayCategory: e.target.value as TimeOfDayCategory | '',
                          })
                        }
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(
                          needsReview(cand.confidence.timeOfDayCategory, !cand.timeOfDayCategory)
                        )}`}
                      >
                        <option value="">Select…</option>
                        {TOD_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {cand.frequencyType === 'every_n_days' && (
                    <label className="block">
                      <span className="text-xs font-medium text-[#666066]">
                        Interval (days) *
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={cand.intervalDays ?? ''}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            intervalDays: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="e.g. 14"
                        className={`mt-1 min-h-[44px] w-40 rounded-xl border px-3 text-sm outline-none ${inputBorder(
                          !cand.intervalDays
                        )}`}
                      />
                    </label>
                  )}

                  {cand.frequencyType === 'fixed_times' && (
                    <div>
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Fixed times (24h)
                        {timesFlag && (
                          <span className="font-semibold text-[#D97706]">
                            Add time(s)
                          </span>
                        )}
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {cand.timesOfDay.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECE7] px-3 py-1 text-xs font-semibold text-[#1F1D20]"
                          >
                            {t}
                            <button
                              type="button"
                              onClick={() => removeTimeFromCandidate(cand.tempId, t)}
                              className="text-[#666066] hover:text-[#DC2626]"
                              aria-label={`Remove ${t}`}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="time"
                          value={timeInputs[cand.tempId] || '08:00'}
                          onChange={(e) =>
                            setTimeInputs((prev) => ({
                              ...prev,
                              [cand.tempId]: e.target.value,
                            }))
                          }
                          className={`min-h-[44px] rounded-xl border px-3 text-sm outline-none ${inputBorder(timesFlag)}`}
                        />
                        <button
                          type="button"
                          onClick={() => addTimeToCandidate(cand.tempId)}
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
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Pickups left
                        {pickupsFlag && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={cand.pickupsLeft ?? ''}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            pickupsLeft:
                              e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        placeholder="e.g. 4"
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(pickupsFlag)}`}
                      />
                    </label>

                    <label className="block">
                      <span className="flex items-center justify-between text-xs font-medium text-[#666066]">
                        Prescription expiry
                        {expiryFlag && (
                          <span className="font-semibold text-[#D97706]">Check</span>
                        )}
                      </span>
                      <input
                        type="date"
                        value={cand.expiryDate || ''}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            expiryDate: e.target.value || null,
                            renewalDate: cand.renewalDate || e.target.value || null,
                          })
                        }
                        className={`mt-1 min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none ${inputBorder(expiryFlag)}`}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#666066]">
                        Renewal date
                      </span>
                      <input
                        type="date"
                        value={cand.renewalDate || ''}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, {
                            renewalDate: e.target.value || null,
                          })
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm outline-none focus:border-[#C81E4B]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-medium text-[#666066]">Notes</span>
                    <input
                      type="text"
                      value={cand.notes}
                      onChange={(e) =>
                        updateCandidate(cand.tempId, { notes: e.target.value })
                      }
                      placeholder="Optional notes"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm outline-none focus:border-[#C81E4B]"
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setCandidates((prev) => [...prev, createBlankCandidate()])}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-white text-sm font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
          >
            <Plus className="h-4 w-4" />
            Add another medicine
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Confirm and save ({candidates.filter((c) => c.name.trim()).length})
          </button>
        </form>
      )}
    </div>
  );
}
