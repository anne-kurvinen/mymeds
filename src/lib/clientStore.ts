import { addDays, getLocalDateString } from './reminders';
import type { LocalStoreState, Medicine, PickupLog } from './types';

export const STORAGE_KEY = 'mymeds_local_v1';
const ACCOUNTS_KEY = 'mymeds_local_accounts_v1';
const ACTIVE_USER_KEY = 'mymeds_local_active_user_v1';
const PDF_DB_NAME = 'mymeds_pdfs_v1';
const PDF_STORE_NAME = 'pdfs';

export interface LocalUser {
  email: string;
  createdAt: string;
}

interface StoredLocalAccount {
  email: string;
  passwordHash: string;
  createdAt: string;
}

async function hashLocalPassword(email: string, password: string): Promise<string> {
  const input = `${email.toLowerCase()}::${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(unescape(encodeURIComponent(input)));
}

function readLocalAccounts(): StoredLocalAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadActiveLocalUser(): LocalUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalUser>;
    if (!parsed?.email) return null;
    return {
      email: parsed.email,
      createdAt: parsed.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function signUpLocalAccount(
  emailRaw: string,
  password: string
): Promise<{ user?: LocalUser; error?: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const accounts = readLocalAccounts();
  if (accounts.some((a) => a.email === email)) {
    return { error: 'An account with this email already exists. Try signing in.' };
  }

  const passwordHash = await hashLocalPassword(email, password);
  const createdAt = new Date().toISOString();
  accounts.push({ email, passwordHash, createdAt });
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));

  const user: LocalUser = { email, createdAt };
  window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
  return { user };
}

export async function signInLocalAccount(
  emailRaw: string,
  password: string
): Promise<{ user?: LocalUser; error?: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return { error: 'Please enter both email and password.' };
  }

  const accounts = readLocalAccounts();
  const match = accounts.find((a) => a.email === email);
  if (!match) {
    return { error: 'No account found with this email on this browser. Switch to Sign up to create one.' };
  }

  const passwordHash = await hashLocalPassword(email, password);
  if (match.passwordHash !== passwordHash) {
    return { error: 'Incorrect password.' };
  }

  const user: LocalUser = { email: match.email, createdAt: match.createdAt };
  window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
  return { user };
}

export function signOutLocalAccount(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACTIVE_USER_KEY);
}

export function getEmptyStore(): LocalStoreState {
  return {
    version: 1,
    medicines: [],
    pickupLogs: [],
  };
}

export function loadLocalStore(): LocalStoreState {
  if (typeof window === 'undefined') return getEmptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getEmptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalStoreState>;
    return {
      version: 1,
      medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
      pickupLogs: Array.isArray(parsed.pickupLogs) ? parsed.pickupLogs : [],
    };
  } catch {
    return getEmptyStore();
  }
}

export function saveLocalStore(state: LocalStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// IndexedDB helper for privately storing uploaded PDFs inside the user's browser
function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PDF_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PDF_STORE_NAME)) {
        db.createObjectStore(PDF_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePdfLocally(file: File): Promise<{ pdfId: string; filename: string }> {
  const pdfId = generateId('pdf');
  const filename = file.name || 'prescription.pdf';
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return { pdfId, filename };
  }
  const db = await openPdfDb();
  const buffer = await file.arrayBuffer();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, 'readwrite');
    tx.objectStore(PDF_STORE_NAME).put({
      id: pdfId,
      filename,
      type: 'application/pdf',
      data: buffer,
      savedAt: new Date().toISOString(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return { pdfId, filename };
}

export async function openPdfLocally(pdfId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return false;
  const db = await openPdfDb();
  const record = await new Promise<{
    id: string;
    filename: string;
    data: ArrayBuffer;
  } | null>((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, 'readonly');
    const req = tx.objectStore(PDF_STORE_NAME).get(pdfId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });

  if (!record?.data) return false;
  const blob = new Blob([record.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

export async function clearAllLocalPdfs(): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  const db = await openPdfDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, 'readwrite');
    tx.objectStore(PDF_STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function buildSampleData(): {
  medicines: Medicine[];
  pickupLogs: PickupLog[];
} {
  const todayStr = getLocalDateString();
  const nowIso = new Date().toISOString();

  const idLevo = generateId('med');
  const idMetformin = generateId('med');
  const idInsulin = generateId('med');
  const idBiologic = generateId('med');
  const idInhaler = generateId('med');

  const medicines: Medicine[] = [
    {
      id: idLevo,
      name: 'Levothyroxine',
      strength: '50 mcg',
      doseText: '0.75 tablet once daily',
      frequencyType: 'fixed_times',
      intervalDays: null,
      timesOfDay: ['07:30'],
      timeOfDayCategory: 'Morning',
      pickupsLeft: 2,
      pickupIntervalDays: 90,
      nextPickupDate: addDays(todayStr, 6),
      prescriptionExpiryDate: addDays(todayStr, 140),
      renewalDate: addDays(todayStr, 120),
      notes: 'Take on an empty stomach 30 min before breakfast.',
      pdfId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idMetformin,
      name: 'Metformin',
      strength: '500 mg',
      doseText: '1 tablet twice daily',
      frequencyType: 'fixed_times',
      intervalDays: null,
      timesOfDay: ['08:00', '20:00'],
      timeOfDayCategory: 'Morning',
      pickupsLeft: 1,
      pickupIntervalDays: 90,
      nextPickupDate: addDays(todayStr, -2),
      prescriptionExpiryDate: addDays(todayStr, 12),
      renewalDate: addDays(todayStr, 10),
      notes: 'Take with meals.',
      pdfId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idInsulin,
      name: 'Insulin Aspart',
      strength: '100 units/ml',
      doseText: '24-28 units at meals',
      frequencyType: 'with_meals',
      intervalDays: null,
      timesOfDay: [],
      timeOfDayCategory: 'Not stated',
      pickupsLeft: 3,
      pickupIntervalDays: 60,
      nextPickupDate: addDays(todayStr, 28),
      prescriptionExpiryDate: addDays(todayStr, 210),
      renewalDate: addDays(todayStr, 190),
      notes: 'Fast-acting mealtime insulin.',
      pdfId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idBiologic,
      name: 'Adalimumab',
      strength: '40 mg',
      doseText: '1 injection every 14 days',
      frequencyType: 'every_n_days',
      intervalDays: 14,
      timesOfDay: [],
      timeOfDayCategory: 'Evening',
      pickupsLeft: 1,
      pickupIntervalDays: 56,
      nextPickupDate: addDays(todayStr, 18),
      prescriptionExpiryDate: addDays(todayStr, -1),
      renewalDate: addDays(todayStr, -1),
      notes: 'Keep refrigerated between 2-8 °C.',
      pdfId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idInhaler,
      name: 'Salbutamol',
      strength: '100 mcg/dose',
      doseText: '1-2 puffs as needed',
      frequencyType: 'as_needed',
      intervalDays: null,
      timesOfDay: [],
      timeOfDayCategory: 'Not stated',
      pickupsLeft: 4,
      pickupIntervalDays: 90,
      nextPickupDate: addDays(todayStr, 65),
      prescriptionExpiryDate: addDays(todayStr, 300),
      renewalDate: addDays(todayStr, 280),
      notes: 'Relief inhaler.',
      pdfId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const pickupLogs: PickupLog[] = [
    {
      id: generateId('pick'),
      medicineId: idLevo,
      pickedUpDate: addDays(todayStr, -84),
      createdAt: nowIso,
    },
    {
      id: generateId('pick'),
      medicineId: idMetformin,
      pickedUpDate: addDays(todayStr, -92),
      createdAt: nowIso,
    },
  ];

  return { medicines, pickupLogs };
}
