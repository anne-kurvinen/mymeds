import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { readDb } from '@/lib/server/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const db = readDb();
  const pdfMap = new Map(
    db.pdfs.filter((p) => p.userId === user.id).map((p) => [p.id, p.filename])
  );

  const medicines = db.medicines
    .filter((m) => m.userId === user.id)
    .map((m) => ({
      ...m,
      pdfFilename: m.pdfId ? pdfMap.get(m.pdfId) || null : null,
    }));

  const doseLogs = db.doseLogs.filter((l) => l.userId === user.id);
  const pickupLogs = db.pickupLogs.filter((p) => p.userId === user.id);

  return NextResponse.json({
    user,
    medicines,
    doseLogs,
    pickupLogs,
  });
}
