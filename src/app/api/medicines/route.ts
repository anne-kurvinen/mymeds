import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getLocalDateString } from '@/lib/reminders';
import { getCurrentUser } from '@/lib/server/auth';
import { updateDb } from '@/lib/server/db';
import type { FrequencyType, Medicine, TimeOfDayCategory } from '@/lib/types';

interface MedicineInput {
  name?: string;
  strength?: string;
  doseText?: string;
  frequencyType?: FrequencyType;
  intervalDays?: number | null;
  timesOfDay?: string[];
  timeOfDayCategory?: TimeOfDayCategory;
  pickupsLeft?: number | null;
  pickupIntervalDays?: number;
  nextPickupDate?: string | null;
  prescriptionExpiryDate?: string | null;
  renewalDate?: string | null;
  notes?: string;
  pdfId?: string | null;
}

const VALID_FREQ: FrequencyType[] = ['fixed_times', 'every_n_days', 'with_meals', 'as_needed'];
const VALID_TOD: TimeOfDayCategory[] = ['Morning', 'Evening', 'Not stated'];

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      medicines?: MedicineInput[];
      pdfId?: string | null;
    };

    const incoming = Array.isArray(body.medicines) ? body.medicines : [];
    if (incoming.length === 0) {
      return NextResponse.json(
        { error: 'Please provide at least one medicine to save.' },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const todayStr = getLocalDateString();

    const created = updateDb((db) => {
      // Verify PDF ownership if a pdfId is attached
      let verifiedPdfId: string | null = null;
      if (body.pdfId) {
        const ownedPdf = db.pdfs.find(
          (p) => p.id === body.pdfId && p.userId === user.id
        );
        if (ownedPdf) verifiedPdfId = ownedPdf.id;
      }

      const records: Medicine[] = [];
      for (const item of incoming) {
        const name = (item.name || '').trim();
        if (!name) continue;

        const frequencyType: FrequencyType =
          item.frequencyType && VALID_FREQ.includes(item.frequencyType)
            ? item.frequencyType
            : 'fixed_times';

        const timeOfDayCategory: TimeOfDayCategory =
          item.timeOfDayCategory && VALID_TOD.includes(item.timeOfDayCategory)
            ? item.timeOfDayCategory
            : 'Not stated';

        const timesOfDay =
          frequencyType === 'fixed_times' && Array.isArray(item.timesOfDay)
            ? item.timesOfDay.map((t) => t.trim()).filter((t) => /^\d{2}:\d{2}$/.test(t))
            : [];

        const intervalDays =
          frequencyType === 'every_n_days' &&
          typeof item.intervalDays === 'number' &&
          item.intervalDays > 0
            ? Math.round(item.intervalDays)
            : null;

        const pickupsLeft =
          typeof item.pickupsLeft === 'number' && Number.isFinite(item.pickupsLeft)
            ? Math.max(0, Math.round(item.pickupsLeft))
            : null;

        const pickupIntervalDays =
          typeof item.pickupIntervalDays === 'number' && item.pickupIntervalDays > 0
            ? Math.round(item.pickupIntervalDays)
            : 90;

        const medPdfId = item.pdfId === null ? null : verifiedPdfId || item.pdfId || null;

        const med: Medicine = {
          id: `med-${crypto.randomBytes(6).toString('hex')}`,
          userId: user.id,
          name,
          strength: (item.strength || '').trim(),
          doseText: (item.doseText || '').trim(), // Stored verbatim!
          frequencyType,
          intervalDays,
          timesOfDay,
          timeOfDayCategory,
          pickupsLeft,
          pickupIntervalDays,
          nextPickupDate: item.nextPickupDate || null,
          prescriptionExpiryDate: item.prescriptionExpiryDate || null,
          renewalDate: item.renewalDate || item.prescriptionExpiryDate || null,
          notes: (item.notes || '').trim(),
          pdfId: medPdfId,
          scheduleStartDate: todayStr,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        db.medicines.push(med);
        records.push(med);
      }

      return records;
    });

    if (created.length === 0) {
      return NextResponse.json(
        { error: 'Each medicine must have a name.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ medicines: created }, { status: 201 });
  } catch (err) {
    console.error('Create medicines error:', err);
    return NextResponse.json({ error: 'Unable to save medicines.' }, { status: 500 });
  }
}
