import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { updateDb } from '@/lib/server/db';
import { buildSampleAccountRecords } from '@/lib/server/demoSeed';

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sample = buildSampleAccountRecords(user.id);

  updateDb((db) => {
    db.medicines.push(...sample.medicines);
    db.doseLogs.push(...sample.doseLogs);
    db.pickupLogs.push(...sample.pickupLogs);
  });

  return NextResponse.json({ ok: true, added: sample.medicines.length });
}
