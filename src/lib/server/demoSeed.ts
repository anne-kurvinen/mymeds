import crypto from 'node:crypto';
import { addDays, getLocalDateString } from '../reminders';
import type { DoseLog, Medicine, PickupLog } from '../types';

export function buildSampleAccountRecords(userId: string): {
  medicines: Medicine[];
  doseLogs: DoseLog[];
  pickupLogs: PickupLog[];
} {
  const todayStr = getLocalDateString();
  const nowIso = new Date().toISOString();
  const startDate = addDays(todayStr, -6);

  const idLevo = `med-${crypto.randomBytes(5).toString('hex')}`;
  const idMetformin = `med-${crypto.randomBytes(5).toString('hex')}`;
  const idInsulin = `med-${crypto.randomBytes(5).toString('hex')}`;
  const idBiologic = `med-${crypto.randomBytes(5).toString('hex')}`;
  const idAlbuterol = `med-${crypto.randomBytes(5).toString('hex')}`;

  const medicines: Medicine[] = [
    {
      id: idLevo,
      userId,
      name: 'Levothyroxine',
      strength: '50 mcg',
      doseText: '0.75 tablet / day',
      frequencyType: 'fixed_times',
      intervalDays: null,
      timesOfDay: ['07:30'],
      timeOfDayCategory: 'Morning',
      pickupsLeft: 2,
      pickupIntervalDays: 90,
      nextPickupDate: addDays(todayStr, 6), // Due within 14 days (amber)
      prescriptionExpiryDate: addDays(todayStr, 140),
      renewalDate: addDays(todayStr, 120),
      notes: 'Take on an empty stomach 30 min before breakfast.',
      pdfId: null,
      scheduleStartDate: startDate,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idMetformin,
      userId,
      name: 'Metformin',
      strength: '500 mg',
      doseText: '1 tablet twice daily',
      frequencyType: 'fixed_times',
      intervalDays: null,
      timesOfDay: ['08:00', '20:00'],
      timeOfDayCategory: 'Morning',
      pickupsLeft: 1, // Triggers renewal reminder (Pickups left = 1)
      pickupIntervalDays: 90,
      nextPickupDate: addDays(todayStr, -2), // Overdue pickup (red)
      prescriptionExpiryDate: addDays(todayStr, 12),
      renewalDate: addDays(todayStr, 10), // Due within 14 days (amber)
      notes: 'Take with meals.',
      pdfId: null,
      scheduleStartDate: startDate,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idInsulin,
      userId,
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
      notes: 'Adjust based on meal size as directed by clinic.',
      pdfId: null,
      scheduleStartDate: startDate,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idBiologic,
      userId,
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
      prescriptionExpiryDate: addDays(todayStr, -1), // Overdue renewal (red)
      renewalDate: addDays(todayStr, -1),
      notes: 'Keep refrigerated between 2-8 °C.',
      pdfId: null,
      scheduleStartDate: addDays(todayStr, -14),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: idAlbuterol,
      userId,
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
      scheduleStartDate: startDate,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // Seed recent taken doses, intentionally leaving 1-2 missed doses in the last 7 days
  const doseLogs: DoseLog[] = [];
  for (let offset = -6; offset <= -1; offset++) {
    const d = addDays(todayStr, offset);

    // Levothyroxine taken every day except 2 days ago (shows in Missed section!)
    if (offset !== -2) {
      doseLogs.push({
        id: `log-${crypto.randomBytes(5).toString('hex')}`,
        userId,
        medicineId: idLevo,
        scheduledDate: d,
        scheduledTime: '07:30',
        status: 'taken',
        markedAt: `${d}T07:35:00.000Z`,
      });
    }

    // Metformin 08:00 always taken; 20:00 missed yesterday (shows in Missed section!)
    doseLogs.push({
      id: `log-${crypto.randomBytes(5).toString('hex')}`,
      userId,
      medicineId: idMetformin,
      scheduledDate: d,
      scheduledTime: '08:00',
      status: 'taken',
      markedAt: `${d}T08:04:00.000Z`,
    });
    if (offset !== -1) {
      doseLogs.push({
        id: `log-${crypto.randomBytes(5).toString('hex')}`,
        userId,
        medicineId: idMetformin,
        scheduledDate: d,
        scheduledTime: '20:00',
        status: 'taken',
        markedAt: `${d}T20:10:00.000Z`,
      });
    }
  }

  // Last biologic injection was 14 days ago -> due today!
  doseLogs.push({
    id: `log-${crypto.randomBytes(5).toString('hex')}`,
    userId,
    medicineId: idBiologic,
    scheduledDate: addDays(todayStr, -14),
    scheduledTime: null,
    status: 'taken',
    markedAt: `${addDays(todayStr, -14)}T19:00:00.000Z`,
  });

  // Seed a past pickup log for Levothyroxine so pickup countdown is derived from real log
  const pickupLogs: PickupLog[] = [
    {
      id: `pick-${crypto.randomBytes(5).toString('hex')}`,
      userId,
      medicineId: idLevo,
      pickedUpDate: addDays(todayStr, -84), // +90d = due in 6 days
      createdAt: nowIso,
    },
    {
      id: `pick-${crypto.randomBytes(5).toString('hex')}`,
      userId,
      medicineId: idMetformin,
      pickedUpDate: addDays(todayStr, -92), // +90d = overdue by 2 days
      createdAt: nowIso,
    },
  ];

  return { medicines, doseLogs, pickupLogs };
}
