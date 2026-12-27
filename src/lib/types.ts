export type FrequencyType = 'fixed_times' | 'every_n_days' | 'with_meals' | 'as_needed';

export type TimeOfDayCategory = 'Morning' | 'Evening' | 'Not stated';

export interface Medicine {
  id: string;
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
  showInDoseList?: boolean; // Defaults to true; false hides duplicate/secondary Rx from Medicines & doses
  pdfId: string | null;
  pdfFilename?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PickupLog {
  id: string;
  medicineId: string;
  pickedUpDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface LocalStoreState {
  version: 1;
  medicines: Medicine[];
  pickupLogs: PickupLog[];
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
