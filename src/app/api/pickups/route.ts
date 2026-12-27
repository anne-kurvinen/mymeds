import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { addDays, getLocalDateString } from '@/lib/reminders';
import { getCurrentUser } from '@/lib/server/auth';
import { updateDb } from '@/lib/server/db';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      medicineId?: string;
      pickedUpDate?: string;
    };

    if (!body.medicineId) {
      return NextResponse.json({ error: 'medicineId is required.' }, { status: 400 });
    }

    const pickedUpDate = body.pickedUpDate || getLocalDateString();
    const nowIso = new Date().toISOString();

    const result = updateDb((db) => {
      const idx = db.medicines.findIndex(
        (m) => m.id === body.medicineId && m.userId === user.id
      );
      if (idx === -1) return null;

      const med = db.medicines[idx];
      const nextPickupsLeft =
        med.pickupsLeft !== null ? Math.max(0, med.pickupsLeft - 1) : null;
      const interval = med.pickupIntervalDays > 0 ? med.pickupIntervalDays : 90;
      const nextPickupDate =
        nextPickupsLeft !== null && nextPickupsLeft <= 0
          ? null
          : addDays(pickedUpDate, interval);

      const pickupLog = {
        id: `pick-${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        medicineId: med.id,
        pickedUpDate,
        createdAt: nowIso,
      };

      db.pickupLogs.push(pickupLog);
      db.medicines[idx] = {
        ...med,
        pickupsLeft: nextPickupsLeft,
        nextPickupDate,
        updatedAt: nowIso,
      };

      return {
        medicine: db.medicines[idx],
        pickupLog,
      };
    });

    if (!result) {
      return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error('Pickup log error:', err);
    return NextResponse.json({ error: 'Unable to log pickup.' }, { status: 500 });
  }
}
