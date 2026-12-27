import type { DoseLog, Medicine, PickupLog } from './types';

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
        : 'Daily at fixed times';
    case 'every_n_days':
      return med.intervalDays ? `Every ${med.intervalDays} days` : 'Every N days';
    case 'with_meals':
      return 'With meals (no fixed time)';
    case 'as_needed':
      return 'As needed';
  }
}

/**
 * Small Feature 2: Pickup countdown
 * Computes next pickup date based on the latest logged pickup (or stored nextPickupDate).
 */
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

/**
 * Interval medicines (every_n_days):
 * Calculate next due date from the last date the user marked the dose as taken.
 */
export function getIntervalNextDueDate(
  med: Medicine,
  doseLogs: DoseLog[],
  todayStr: string = getLocalDateString()
): string | null {
  if (med.frequencyType !== 'every_n_days') return null;
  const interval = med.intervalDays && med.intervalDays > 0 ? med.intervalDays : 1;

  const takenLogs = doseLogs
    .filter((l) => l.medicineId === med.id && l.status === 'taken')
    .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));

  if (takenLogs.length === 0) {
    return med.scheduleStartDate || todayStr;
  }
  return addDays(takenLogs[0].scheduledDate, interval);
}

export interface CoreReminderItem {
  id: string;
  kind: 'pickup' | 'renewal';
  urgency: 'overdue' | 'due_soon';
  medicine: Medicine;
  dueDate: string | null;
  daysDiff: number | null; // negative = overdue, 0 = today, positive = days left
  headline: string;
  detail: string;
}

/**
 * CORE FEATURE: Pickup and renewal reminders
 * - Overdue (red) first, then due within 14 days (amber)
 * - Reminder when Pickups left is 1 (or 0), or renewal date is within 14 days,
 *   or next pickup date is overdue / within 14 days.
 */
export function getCoreReminders(
  medicines: Medicine[],
  pickupLogs: PickupLog[],
  todayStr: string = getLocalDateString()
): CoreReminderItem[] {
  const items: CoreReminderItem[] = [];

  for (const med of medicines) {
    const nextPickup = getComputedNextPickupDate(med, pickupLogs);
    const effectiveRenewalDate = med.renewalDate || med.prescriptionExpiryDate;

    // 1. Pickup reminder (only when pickups remain and nextPickup exists)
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

  // Overdue (red) first, then due within 14 days (amber), sorted by soonest date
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

export interface TimedDoseItem {
  key: string;
  medicine: Medicine;
  scheduledDate: string;
  scheduledTime: string;
  status: 'due' | 'taken' | 'missed';
  log?: DoseLog;
}

export interface TextOnlyDoseItem {
  key: string;
  medicine: Medicine;
  scheduledDate: string;
  takenToday: boolean;
  log?: DoseLog;
  intervalNextDueDate?: string | null;
  intervalDaysDiff?: number | null;
}

function isPast60Minutes(
  scheduledDate: string,
  scheduledTime: string,
  now: Date
): boolean {
  const [y, m, d] = scheduledDate.split('-').map(Number);
  const [hh, mm] = scheduledTime.split(':').map(Number);
  const scheduled = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  return now.getTime() - scheduled.getTime() >= 60 * 60 * 1000;
}

/**
 * Today's fixed-time doses (with automatic 60-minute missed detection).
 */
export function getTodaysTimedDoses(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  now: Date = new Date()
): TimedDoseItem[] {
  const todayStr = getLocalDateString(now);
  const logMap = new Map<string, DoseLog>();

  for (const log of doseLogs) {
    if (log.scheduledDate === todayStr && log.scheduledTime) {
      logMap.set(`${log.medicineId}__${log.scheduledTime}`, log);
    }
  }

  const items: TimedDoseItem[] = [];
  for (const med of medicines) {
    if (med.frequencyType !== 'fixed_times') continue;
    for (const time of med.timesOfDay) {
      const key = `${med.id}__${time}`;
      const log = logMap.get(key);
      let status: 'due' | 'taken' | 'missed' = 'due';
      if (log?.status === 'taken') {
        status = 'taken';
      } else if (log?.status === 'missed' || isPast60Minutes(todayStr, time, now)) {
        status = 'missed';
      }

      items.push({
        key,
        medicine: med,
        scheduledDate: todayStr,
        scheduledTime: time,
        status,
        log,
      });
    }
  }

  items.sort((a, b) => {
    const t = a.scheduledTime.localeCompare(b.scheduledTime);
    if (t !== 0) return t;
    return a.medicine.name.localeCompare(b.medicine.name);
  });

  return items;
}

/**
 * Today's text-only / non-fixed-time doses:
 * - with_meals, as_needed, and every_n_days (showing next due date)
 */
export function getTodaysTextOnlyDoses(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  now: Date = new Date()
): TextOnlyDoseItem[] {
  const todayStr = getLocalDateString(now);
  const items: TextOnlyDoseItem[] = [];

  for (const med of medicines) {
    // Only skip fixed_times medicines that actually have clock times set
    if (med.frequencyType === 'fixed_times' && med.timesOfDay.length > 0) continue;

    const todayLog = doseLogs.find(
      (l) =>
        l.medicineId === med.id &&
        l.scheduledDate === todayStr &&
        l.status === 'taken'
    );

    if (med.frequencyType === 'every_n_days') {
      const nextDue = getIntervalNextDueDate(med, doseLogs, todayStr);
      const diff = nextDue ? daysBetween(todayStr, nextDue) : 0;
      // Show on Today if taken today, due today, overdue, or due within 3 days
      if (todayLog || diff <= 3) {
        items.push({
          key: `text-${med.id}-${todayStr}`,
          medicine: med,
          scheduledDate: todayStr,
          takenToday: Boolean(todayLog),
          log: todayLog,
          intervalNextDueDate: nextDue,
          intervalDaysDiff: diff,
        });
      }
      continue;
    }

    items.push({
      key: `text-${med.id}-${todayStr}`,
      medicine: med,
      scheduledDate: todayStr,
      takenToday: Boolean(todayLog),
      log: todayLog,
    });
  }

  items.sort((a, b) => a.medicine.name.localeCompare(b.medicine.name));
  return items;
}

export interface MissedDoseItem {
  key: string;
  medicine: Medicine;
  scheduledDate: string;
  scheduledTime: string;
}

/**
 * SMALL FEATURE 1: Missed-dose log (last 7 days)
 * Any fixed-time dose not marked taken within 60 minutes of its scheduled time.
 */
export function getMissedDosesLast7Days(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  now: Date = new Date()
): MissedDoseItem[] {
  const todayStr = getLocalDateString(now);
  const takenSet = new Set<string>();

  for (const log of doseLogs) {
    if (log.status === 'taken' && log.scheduledTime) {
      takenSet.add(`${log.medicineId}__${log.scheduledDate}__${log.scheduledTime}`);
    }
  }

  const missed: MissedDoseItem[] = [];

  for (let offset = 0; offset >= -6; offset--) {
    const dateStr = addDays(todayStr, offset);

    for (const med of medicines) {
      if (med.frequencyType !== 'fixed_times') continue;
      if (med.scheduleStartDate && dateStr < med.scheduleStartDate) continue;

      for (const time of med.timesOfDay) {
        const key = `${med.id}__${dateStr}__${time}`;
        if (takenSet.has(key)) continue;

        if (isPast60Minutes(dateStr, time, now)) {
          missed.push({
            key,
            medicine: med,
            scheduledDate: dateStr,
            scheduledTime: time,
          });
        }
      }
    }
  }

  // Newest missed first
  missed.sort((a, b) => {
    const d = b.scheduledDate.localeCompare(a.scheduledDate);
    if (d !== 0) return d;
    return b.scheduledTime.localeCompare(a.scheduledTime);
  });

  return missed;
}
