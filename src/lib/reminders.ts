import type { Medicine, PickupLog } from './types';

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

export function daysBetween(fromStr: string, toStr: string): number {
  const from = parseLocalDate(fromStr);
  const to = parseLocalDate(toStr);
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Not set';
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatWeekdayDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatFrequencyLabel(med: Medicine): string {
  switch (med.frequencyType) {
    case 'fixed_times':
      return med.timesOfDay.length > 0
        ? `Daily at ${med.timesOfDay.join(', ')}`
        : 'Daily';
    case 'every_n_days':
      return med.intervalDays ? `Every ${med.intervalDays} days` : 'Every N days';
    case 'with_meals':
      return 'With meals (no fixed time)';
    case 'as_needed':
      return 'As needed';
  }
}

export function getComputedNextPickupDate(
  med: Medicine,
  pickupLogs: PickupLog[]
): string | null {
  if (med.pickupsLeft !== null && med.pickupsLeft <= 0) {
    return null;
  }
  const medPickups = pickupLogs
    .filter((p) => p.medicineId === med.id)
    .sort((a, b) => b.pickedUpDate.localeCompare(a.pickedUpDate));

  if (medPickups.length > 0) {
    const interval = med.pickupIntervalDays > 0 ? med.pickupIntervalDays : 90;
    return addDays(medPickups[0].pickedUpDate, interval);
  }
  return med.nextPickupDate;
}

export interface CoreReminderItem {
  id: string;
  kind: 'pickup' | 'renewal';
  urgency: 'overdue' | 'due_soon';
  medicine: Medicine;
  dueDate: string | null;
  daysDiff: number | null;
  headline: string;
  detail: string;
}

export function getCoreReminders(
  medicines: Medicine[],
  pickupLogs: PickupLog[],
  todayStr: string = getLocalDateString()
): CoreReminderItem[] {
  const items: CoreReminderItem[] = [];

  for (const med of medicines) {
    const nextPickup = getComputedNextPickupDate(med, pickupLogs);
    const effectiveRenewalDate = med.renewalDate || med.prescriptionExpiryDate;

    // 1. Pickup reminder (when pickups remain and next pickup is overdue or within 14 days)
    if (nextPickup && (med.pickupsLeft === null || med.pickupsLeft > 0)) {
      const diff = daysBetween(todayStr, nextPickup);
      if (diff <= 14) {
        items.push({
          id: `pickup-${med.id}`,
          kind: 'pickup',
          urgency: diff < 0 ? 'overdue' : 'due_soon',
          medicine: med,
          dueDate: nextPickup,
          daysDiff: diff,
          headline:
            diff < 0
              ? `Pickup overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`
              : diff === 0
                ? 'Pickup due today'
                : `Pickup due in ${diff} day${diff === 1 ? '' : 's'}`,
          detail:
            med.pickupsLeft !== null
              ? `${med.pickupsLeft} pickup${med.pickupsLeft === 1 ? '' : 's'} left · Next pickup ${formatShortDate(nextPickup)}`
              : `Next pickup ${formatShortDate(nextPickup)}`,
        });
      }
    }

    // 2. Renewal reminder (when Pickups left <= 1 OR renewalDate <= 14 days)
    const renewalDiff = effectiveRenewalDate
      ? daysBetween(todayStr, effectiveRenewalDate)
      : null;
    const lowPickups = med.pickupsLeft !== null && med.pickupsLeft <= 1;
    const renewalDueOrOverdue = renewalDiff !== null && renewalDiff <= 14;

    if (lowPickups || renewalDueOrOverdue) {
      const isOverdue =
        (renewalDiff !== null && renewalDiff < 0) ||
        (med.pickupsLeft !== null && med.pickupsLeft === 0);

      let headline = 'Renew prescription soon';
      if (renewalDiff !== null && renewalDiff < 0) {
        headline = `Renewal overdue by ${Math.abs(renewalDiff)} day${Math.abs(renewalDiff) === 1 ? '' : 's'}`;
      } else if (med.pickupsLeft === 0) {
        headline = 'No pickups left — renew prescription';
      } else if (med.pickupsLeft === 1 && renewalDueOrOverdue && renewalDiff !== null) {
        headline =
          renewalDiff === 0
            ? '1 pickup left · Renewal due today'
            : `1 pickup left · Renewal in ${renewalDiff}d`;
      } else if (med.pickupsLeft === 1) {
        headline = 'Only 1 pickup left — plan renewal';
      } else if (renewalDiff === 0) {
        headline = 'Prescription renewal due today';
      } else if (renewalDiff !== null) {
        headline = `Renewal due in ${renewalDiff} day${renewalDiff === 1 ? '' : 's'}`;
      }

      const detailParts: string[] = [];
      if (med.pickupsLeft !== null) {
        detailParts.push(
          `${med.pickupsLeft} pickup${med.pickupsLeft === 1 ? '' : 's'} left`
        );
      }
      if (effectiveRenewalDate) {
        detailParts.push(`Renewal ${formatShortDate(effectiveRenewalDate)}`);
      }

      items.push({
        id: `renewal-${med.id}`,
        kind: 'renewal',
        urgency: isOverdue ? 'overdue' : 'due_soon',
        medicine: med,
        dueDate: effectiveRenewalDate,
        daysDiff: renewalDiff,
        headline,
        detail: detailParts.join(' · '),
      });
    }
  }

  items.sort((a, b) => {
    if (a.urgency !== b.urgency) {
      return a.urgency === 'overdue' ? -1 : 1;
    }
    const aDays = a.daysDiff ?? 999;
    const bDays = b.daysDiff ?? 999;
    if (aDays !== bDays) return aDays - bDays;
    return a.medicine.name.localeCompare(b.medicine.name);
  });

  return items;
}

export interface UpcomingPrescriptionItem {
  medicine: Medicine;
  nextPickupDate: string | null;
  renewalDate: string | null;
  sortDate: string;
}

/**
 * Returns prescription medicines (those tracking pickups or renewal/expiry dates)
 * that are NOT already in the urgent (overdue / due-within-14-days / 1-pickup-left) list,
 * sorted by soonest pickup or renewal date.
 */
export function getUpcomingPrescriptions(
  medicines: Medicine[],
  pickupLogs: PickupLog[],
  urgentMedicineIds: Set<string>
): UpcomingPrescriptionItem[] {
  const list: UpcomingPrescriptionItem[] = [];

  for (const med of medicines) {
    if (urgentMedicineIds.has(med.id)) continue;

    const nextPickupDate = getComputedNextPickupDate(med, pickupLogs);
    const renewalDate = med.renewalDate || med.prescriptionExpiryDate;
    const isPrescription =
      med.pickupsLeft !== null || Boolean(nextPickupDate) || Boolean(renewalDate);

    if (!isPrescription) continue;

    list.push({
      medicine: med,
      nextPickupDate,
      renewalDate,
      sortDate: nextPickupDate || renewalDate || '9999-12-31',
    });
  }

  list.sort((a, b) => {
    const d = a.sortDate.localeCompare(b.sortDate);
    if (d !== 0) return d;
    return a.medicine.name.localeCompare(b.medicine.name);
  });

  return list;
}

/**
 * Deduplicates medicines for the "Medicines & doses" overview so only 1 of each
 * medicine appears (filtering out records where showInDoseList === false and
 * collapsing duplicate name+strength entries).
 */
export function getUniqueMedicinesForDoseList(medicines: Medicine[]): Medicine[] {
  const seen = new Set<string>();
  const unique: Medicine[] = [];

  const sorted = [...medicines].sort((a, b) => a.name.localeCompare(b.name));
  for (const med of sorted) {
    if (med.showInDoseList === false) continue;
    const key = `${med.name.trim().toLowerCase()}__${med.strength.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(med);
  }

  return unique;
}
