import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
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
      scheduledDate?: string;
      scheduledTime?: string | null;
      action?: 'take' | 'undo';
    };

    const { medicineId, scheduledDate, scheduledTime = null, action = 'take' } = body;

    if (!medicineId || !scheduledDate) {
      return NextResponse.json(
        { error: 'medicineId and scheduledDate are required.' },
        { status: 400 }
      );
    }

    const result = updateDb((db) => {
      const med = db.medicines.find((m) => m.id === medicineId && m.userId === user.id);
      if (!med) return null;

      // Remove any existing log for this slot
      db.doseLogs = db.doseLogs.filter(
        (l) =>
          !(
            l.userId === user.id &&
            l.medicineId === medicineId &&
            l.scheduledDate === scheduledDate &&
            (l.scheduledTime || null) === (scheduledTime || null)
          )
      );

      if (action === 'undo') {
        return { undone: true };
      }

      const newLog = {
        id: `log-${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        medicineId,
        scheduledDate,
        scheduledTime: scheduledTime || null,
        status: 'taken' as const,
        markedAt: new Date().toISOString(),
      };

      db.doseLogs.push(newLog);
      return { log: newLog };
    });

    if (!result) {
      return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('Dose log error:', err);
    return NextResponse.json({ error: 'Unable to update dose log.' }, { status: 500 });
  }
}
