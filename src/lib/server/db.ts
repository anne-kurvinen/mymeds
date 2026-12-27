import fs from 'node:fs';
import path from 'node:path';
import type { DoseLog, Medicine, PdfRecord, PickupLog } from '../types';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  medicines: Medicine[];
  doseLogs: DoseLog[];
  pickupLogs: PickupLog[];
  pdfs: PdfRecord[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PDF_DIR = path.join(DATA_DIR, 'pdfs');

function ensureStorageDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PDF_DIR)) {
    fs.mkdirSync(PDF_DIR, { recursive: true });
  }
}

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    sessions: [],
    medicines: [],
    doseLogs: [],
    pickupLogs: [],
    pdfs: [],
  };
}

export function readDb(): DatabaseSchema {
  ensureStorageDirs();
  if (!fs.existsSync(DB_FILE)) {
    return emptyDb();
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
      doseLogs: Array.isArray(parsed.doseLogs) ? parsed.doseLogs : [],
      pickupLogs: Array.isArray(parsed.pickupLogs) ? parsed.pickupLogs : [],
      pdfs: Array.isArray(parsed.pdfs) ? parsed.pdfs : [],
    };
  } catch {
    return emptyDb();
  }
}

export function writeDb(db: DatabaseSchema): void {
  ensureStorageDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function updateDb<T>(mutator: (db: DatabaseSchema) => T): T {
  const db = readDb();
  const result = mutator(db);
  writeDb(db);
  return result;
}

export function saveUserPdfFile(
  userId: string,
  pdfId: string,
  buffer: Buffer
): string {
  ensureStorageDirs();
  const userDir = path.join(PDF_DIR, userId);
  if (!fs.existsSync(userDir)) {
    fs.mkdirSync(userDir, { recursive: true });
  }
  const relativePath = path.join(userId, `${pdfId}.pdf`);
  const fullPath = path.join(PDF_DIR, relativePath);
  fs.writeFileSync(fullPath, buffer);
  return relativePath;
}

export function readUserPdfFile(storagePath: string): Buffer | null {
  const safePath = path.resolve(PDF_DIR, storagePath);
  if (!safePath.startsWith(path.resolve(PDF_DIR))) {
    return null;
  }
  if (!fs.existsSync(safePath)) {
    return null;
  }
  return fs.readFileSync(safePath);
}
