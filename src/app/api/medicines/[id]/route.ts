import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { updateDb } from '@/lib/server/db';
import type { FrequencyType, TimeOfDayCategory } from '@/lib/types';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const patch = (await req.json()) as {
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
    };

    const updated = updateDb((db) => {
      const idx = db.medicines.findIndex((m) => m.id === id && m.userId === user.id);
      if (idx === -1) return null;

      const current = db.medicines[idx];
      const nextFreq = patch.frequencyType ?? current.frequencyType;

      const nextMed = {
        ...current,
        name: patch.name !== undefined ? patch.name.trim() || current.name : current.name,
        strength: patch.strength !== undefined ? patch.strength.trim() : current.strength,
        doseText: patch.doseText !== undefined ? patch.doseText.trim() : current.doseText,
        frequencyType: nextFreq,
        intervalDays:
          nextFreq === 'every_n_days'
            ? patch.intervalDays !== undefined
              ? patch.intervalDays
              : current.intervalDays
            : null,
        timesOfDay:
          nextFreq === 'fixed_times'
            ? patch.timesOfDay !== undefined
              ? patch.timesOfDay.filter((t) => /^\d{2}:\d{2}$/.test(t))
              : current.timesOfDay
            : [],
        timeOfDayCategory: patch.timeOfDayCategory ?? current.timeOfDayCategory,
        pickupsLeft:
          patch.pickupsLeft !== undefined
            ? patch.pickupsLeft === null
              ? null
              : Math.max(0, Math.round(patch.pickupsLeft))
            : current.pickupsLeft,
        pickupIntervalDays:
          patch.pickupIntervalDays !== undefined && patch.pickupIntervalDays > 0
            ? Math.round(patch.pickupIntervalDays)
            : current.pickupIntervalDays,
        nextPickupDate:
          patch.nextPickupDate !== undefined ? patch.nextPickupDate || null : current.nextPickupDate,
        prescriptionExpiryDate:
          patch.prescriptionExpiryDate !== undefined
            ? patch.prescriptionExpiryDate || null
            : current.prescriptionExpiryDate,
        renewalDate:
          patch.renewalDate !== undefined ? patch.renewalDate || null : current.renewalDate,
        notes: patch.notes !== undefined ? patch.notes.trim() : current.notes,
        updatedAt: new Date().toISOString(),
      };

      db.medicines[idx] = nextMed;
      return nextMed;
    });

    if (!updated) {
      return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
    }

    return NextResponse.json({ medicine: updated });
  } catch (err) {
    console.error('Update medicine error:', err);
    return NextResponse.json({ error: 'Unable to update medicine.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const removed = updateDb((db) => {
    const exists = db.medicines.some((m) => m.id === id && m.userId === user.id);
    if (!exists) return false;
    db.medicines = db.medicines.filter((m) => !(m.id === id && m.userId === user.id));
    db.doseLogs = db.doseLogs.filter((l) => !(l.medicineId === id && l.userId === user.id));
    db.pickupLogs = db.pickupLogs.filter((p) => !(p.medicineId === id && p.userId === user.id));
    return true;
  });

  if (!removed) {
    return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
