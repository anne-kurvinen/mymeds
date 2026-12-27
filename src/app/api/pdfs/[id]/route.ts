import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { readDb, readUserPdfFile } from '@/lib/server/db';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const db = readDb();

  // Strictly enforce account-owner visibility
  const record = db.pdfs.find((p) => p.id === id && p.userId === user.id);
  if (!record) {
    return NextResponse.json({ error: 'PDF not found.' }, { status: 404 });
  }

  const bytes = readUserPdfFile(record.storagePath);
  if (!bytes) {
    return NextResponse.json({ error: 'PDF file missing from storage.' }, { status: 404 });
  }

  const safeFilename = record.filename.replace(/["\\\r\n]/g, '_');
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${safeFilename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
