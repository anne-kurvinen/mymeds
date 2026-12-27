'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  Send,
  Share2,
  X,
} from 'lucide-react';
import {
  buildMedicineListPdfBytes,
  buildPlainTextMedicineList,
  uint8ToBase64,
} from '@/lib/medicineListPdf';
import { getLocalDateString } from '@/lib/reminders';
import type { Medicine } from '@/lib/types';

interface SendToDoctorModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicines: Medicine[];
}

function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const safeBytes = new Uint8Array(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function SendToDoctorModal({
  isOpen,
  onClose,
  medicines,
}: SendToDoctorModalProps) {
  const [email, setEmail] = useState('');
  const [patientName, setPatientName] = useState('');
  const [note, setNote] = useState('Attached is my current medication list.');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    kind: 'sent' | 'fallback';
    message: string;
    filename: string;
    bytes: Uint8Array;
  } | null>(null);

  if (!isOpen) return null;

  const todayStr = getLocalDateString();
  const filename = `MyMeds-Medication-List-${todayStr}.pdf`;

  function buildCurrentPdf(): Uint8Array {
    return buildMedicineListPdfBytes({
      medicines,
      patientName,
      note,
      generatedDate: todayStr,
    });
  }

  function handleDownloadOnly() {
    setError(null);
    const bytes = buildCurrentPdf();
    triggerPdfDownload(bytes, filename);
  }

  async function handleNativeShare(bytesOverride?: Uint8Array) {
    setError(null);
    try {
      const bytes = bytesOverride || buildCurrentPdf();
      const safeBytes = new Uint8Array(bytes);
      const file = new File([safeBytes], filename, { type: 'application/pdf' });
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: 'Medication List — MyMeds',
          text: note.trim() || 'My current medication list',
          files: [file],
        });
      } else {
        triggerPdfDownload(bytes, filename);
      }
    } catch {
      // User cancelled share sheet
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      const bytes = buildCurrentPdf();
      const pdfBase64 = uint8ToBase64(bytes);
      const subject = patientName.trim()
        ? `Medication list — ${patientName.trim()} (${todayStr})`
        : `Medication list (${todayStr})`;
      const plainBody = buildPlainTextMedicineList(medicines, patientName, note);

      const res = await fetch('/api/send-medicine-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: trimmedEmail,
          subject,
          message: plainBody,
          filename,
          pdfBase64,
        }),
      });

      const data = (await res.json()) as {
        sentDirectly?: boolean;
        fallbackRequired?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Could not send email.');
        return;
      }

      if (data.sentDirectly) {
        setStatus({
          kind: 'sent',
          message: `PDF medication list sent to ${trimmedEmail}.`,
          filename,
          bytes,
        });
        return;
      }

      // Direct server email not configured (no RESEND_API_KEY):
      // Download the real PDF and open the user's email app pre-filled.
      triggerPdfDownload(bytes, filename);
      const mailto = `mailto:${encodeURIComponent(trimmedEmail)}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(plainBody)}`;
      window.location.href = mailto;

      setStatus({
        kind: 'fallback',
        message: `Downloaded ${filename} and opened your email app addressed to ${trimmedEmail}. Attach the downloaded PDF before sending.`,
        filename,
        bytes,
      });
    } catch {
      setError('Network error while preparing your email.');
    } finally {
      setSending(false);
    }
  }

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Send medicine list to doctor's office"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#EAE5E3] bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#1F1D20]">
              Send to doctor&apos;s office
            </h2>
            <p className="mt-0.5 text-xs text-[#666066]">
              Creates a PDF of your {medicines.length} medicine
              {medicines.length === 1 ? '' : 's'} and sends it to the email below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatus(null);
              setError(null);
              onClose();
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF8F8] text-[#666066] hover:bg-[#FDECE7]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626]">
            {error}
          </div>
        )}

        {status ? (
          <div className="mt-4 space-y-4">
            <div
              className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
                status.kind === 'sent'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="leading-relaxed">{status.message}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerPdfDownload(status.bytes, status.filename)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-3.5 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
              >
                <Download className="h-4 w-4" />
                Download PDF again
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => handleNativeShare(status.bytes)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C81E4B] px-3.5 text-xs font-semibold text-white hover:bg-[#A6173E]"
                >
                  <Share2 className="h-4 w-4" />
                  Share PDF
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setStatus(null);
                onClose();
              }}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#EAE5E3] bg-white text-sm font-semibold text-[#666066] hover:text-[#1F1D20]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="mt-4 space-y-3.5">
            <label className="block">
              <span className="text-xs font-medium text-[#666066]">
                Doctor&apos;s office email *
              </span>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A949A]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="clinic@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white pl-9 pr-3 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#666066]">
                Patient name on PDF (optional)
              </span>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Your full name"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EAE5E3] bg-white px-3 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#666066]">
                Short message (optional)
              </span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#EAE5E3] bg-white p-3 text-sm text-[#1F1D20] outline-none focus:border-[#C81E4B]"
              />
            </label>

            <button
              type="submit"
              disabled={sending}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C81E4B] px-5 text-sm font-semibold text-white transition hover:bg-[#A6173E] disabled:opacity-60"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating PDF &amp; sending…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Create PDF &amp; send email
                </>
              )}
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadOnly}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-3 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
              >
                <Download className="h-4 w-4" />
                Download PDF only
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => handleNativeShare()}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#EAE5E3] bg-[#FAF8F8] px-3 text-xs font-semibold text-[#1F1D20] hover:bg-[#FDECE7]"
                >
                  <Share2 className="h-4 w-4" />
                  Share PDF
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
