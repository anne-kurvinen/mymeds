export type FrequencyType = 'fixed_times' | 'every_n_days' | 'with_meals' | 'as_needed';

export type TimeOfDayCategory = 'Morning' | 'Evening' | 'Not stated';

export type DoseStatus = 'due' | 'taken' | 'missed';

export interface UserPublic {
  id: string;
  email: string;
  createdAt: string;
}

export interface Medicine {
  id: string;
  userId: string;
  name: string;
  strength: string;
  doseText: string; // Stored verbatim as written on prescription
  frequencyType: FrequencyType;
  intervalDays: number | null; // Used when frequencyType === 'every_n_days'
  timesOfDay: string[]; // HH:mm list when frequencyType === 'fixed_times'
  timeOfDayCategory: TimeOfDayCategory;
  pickupsLeft: number | null;
  pickupIntervalDays: number; // Days between pickups for countdown (default 90)
  nextPickupDate: string | null; // YYYY-MM-DD
  prescriptionExpiryDate: string | null; // YYYY-MM-DD
  renewalDate: string | null; // YYYY-MM-DD
  notes: string;
  pdfId: string | null;
  pdfFilename?: string | null;
  scheduleStartDate: string; // YYYY-MM-DD — prevents false missed doses before med existed
  createdAt: string;
  updatedAt: string;
}

export interface DoseLog {
  id: string;
  userId: string;
  medicineId: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string | null; // HH:mm for fixed_times, null for text-only / interval
  status: DoseStatus;
  markedAt: string | null; // ISO timestamp
}

export interface PickupLog {
  id: string;
  userId: string;
  medicineId: string;
  pickedUpDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PdfRecord {
  id: string;
  userId: string;
  filename: string;
  storagePath: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface ExtractedFieldConfidence {
  name: number;
  strength: number;
  doseText: number;
  frequencyType: number;
  intervalDays: number;
  timesOfDay: number;
  timeOfDayCategory: number;
  pickupsLeft: number;
  expiryDate: number;
}

export interface ExtractedMedicineCandidate {
  tempId: string;
  name: string;
  strength: string;
  doseText: string;
  frequencyType: FrequencyType | '';
  intervalDays: number | null;
  timesOfDay: string[];
  timeOfDayCategory: TimeOfDayCategory | '';
  pickupsLeft: number | null;
  expiryDate: string | null;
  renewalDate: string | null;
  notes: string;
  confidence: ExtractedFieldConfidence;
}

export interface AccountDataBundle {
  user: UserPublic;
  medicines: Medicine[];
  doseLogs: DoseLog[];
  pickupLogs: PickupLog[];
}
