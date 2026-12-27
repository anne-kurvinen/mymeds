import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { saveUserPdfFile, updateDb } from '@/lib/server/db';
import type {
  ExtractedFieldConfidence,
  ExtractedMedicineCandidate,
  FrequencyType,
  TimeOfDayCategory,
} from '@/lib/types';

const VALID_FREQ: FrequencyType[] = ['fixed_times', 'every_n_days', 'with_meals', 'as_needed'];
const VALID_TOD: TimeOfDayCategory[] = ['Morning', 'Evening', 'Not stated'];

function clampScore(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

function sanitizeCandidate(raw: Record<string, unknown>, index: number): ExtractedMedicineCandidate {
  const rawConf = (raw.confidence && typeof raw.confidence === 'object'
    ? raw.confidence
    : {}) as Record<string, unknown>;

  const confidence: ExtractedFieldConfidence = {
    name: clampScore(rawConf.name),
    strength: clampScore(rawConf.strength),
    doseText: clampScore(rawConf.doseText ?? rawConf.dose_text),
    frequencyType: clampScore(rawConf.frequencyType ?? rawConf.frequency_type),
    intervalDays: clampScore(rawConf.intervalDays ?? rawConf.interval_days),
    timesOfDay: clampScore(rawConf.timesOfDay ?? rawConf.times_of_day),
    timeOfDayCategory: clampScore(rawConf.timeOfDayCategory ?? rawConf.time_of_day_category),
    pickupsLeft: clampScore(rawConf.pickupsLeft ?? rawConf.pickups_left),
    expiryDate: clampScore(rawConf.expiryDate ?? rawConf.expiry_date),
  };

  const freqVal = String(raw.frequencyType ?? raw.frequency_type ?? '').trim();
  const frequencyType: FrequencyType | '' = VALID_FREQ.includes(freqVal as FrequencyType)
    ? (freqVal as FrequencyType)
    : '';

  const todVal = String(raw.timeOfDayCategory ?? raw.time_of_day_category ?? '').trim();
  const timeOfDayCategory: TimeOfDayCategory | '' = VALID_TOD.includes(todVal as TimeOfDayCategory)
    ? (todVal as TimeOfDayCategory)
    : '';

  const rawTimes = raw.timesOfDay ?? raw.times_of_day;
  const timesOfDay = Array.isArray(rawTimes)
    ? rawTimes
        .map((t) => String(t).trim())
        .filter((t) => /^\d{2}:\d{2}$/.test(t))
    : [];

  const rawInterval = raw.intervalDays ?? raw.interval_days;
  const intervalDays =
    rawInterval !== null && rawInterval !== undefined && rawInterval !== '' && Number.isFinite(Number(rawInterval))
      ? Math.max(1, Math.round(Number(rawInterval)))
      : null;

  const rawPickups = raw.pickupsLeft ?? raw.pickups_left;
  const pickupsLeft =
    rawPickups !== null && rawPickups !== undefined && rawPickups !== '' && Number.isFinite(Number(rawPickups))
      ? Math.max(0, Math.round(Number(rawPickups)))
      : null;

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const rawExpiry = String(raw.expiryDate ?? raw.expiry_date ?? '').trim();
  const expiryDate = dateRe.test(rawExpiry) ? rawExpiry : null;

  const rawRenewal = String(raw.renewalDate ?? raw.renewal_date ?? '').trim();
  const renewalDate = dateRe.test(rawRenewal) ? rawRenewal : expiryDate;

  return {
    tempId: `cand-${Date.now()}-${index}`,
    name: String(raw.name ?? '').trim(),
    strength: String(raw.strength ?? '').trim(),
    doseText: String(raw.doseText ?? raw.dose_text ?? '').trim(),
    frequencyType,
    intervalDays,
    timesOfDay,
    timeOfDayCategory,
    pickupsLeft,
    expiryDate,
    renewalDate,
    notes: String(raw.notes ?? '').trim(),
    confidence,
  };
}

function buildEmptyCandidate(): ExtractedMedicineCandidate {
  return {
    tempId: `cand-${Date.now()}-0`,
    name: '',
    strength: '',
    doseText: '',
    frequencyType: '',
    intervalDays: null,
    timesOfDay: [],
    timeOfDayCategory: '',
    pickupsLeft: null,
    expiryDate: null,
    renewalDate: null,
    notes: '',
    confidence: {
      name: 0,
      strength: 0,
      doseText: 0,
      frequencyType: 0,
      intervalDays: 0,
      timesOfDay: 0,
      timeOfDayCategory: 0,
      pickupsLeft: 0,
      expiryDate: 0,
    },
  };
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please upload a PDF prescription file.' },
        { status: 400 }
      );
    }

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      return NextResponse.json(
        { error: 'Only PDF files are supported in version 1.' },
        { status: 400 }
      );
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'PDF file must be under 15 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Save PDF privately for this account owner
    const pdfId = `pdf-${crypto.randomBytes(8).toString('hex')}`;
    const storagePath = saveUserPdfFile(user.id, pdfId, buffer);
    const filename = file.name || 'prescription.pdf';

    updateDb((db) => {
      db.pdfs.push({
        id: pdfId,
        userId: user.id,
        filename,
        storagePath,
        sizeBytes: buffer.length,
        uploadedAt: new Date().toISOString(),
      });
    });

    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        pdfId,
        pdfFilename: filename,
        medicines: [buildEmptyCandidate()],
        aiWarning:
          'Your PDF was saved privately, but ANTHROPIC_API_KEY is not configured in .env.local yet. You can fill in the medicine details below and save, or add ANTHROPIC_API_KEY to enable automatic Claude PDF extraction.',
      });
    }

    const model = process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-20250514';
    const base64Pdf = buffer.toString('base64');

    const prompt = [
      'Read this prescription PDF and extract every medicine listed.',
      'Return ONLY valid JSON — no markdown fences, no commentary, no extra text.',
      'The JSON must have this exact top-level shape: { "medicines": [ ... ] }.',
      'Each object in "medicines" must have these fields:',
      '- "name": string (medicine name only, empty string "" if unclear)',
      '- "strength": string in English metric units (e.g. "500 mg", "50 mcg", "200 units/ml", empty string "" if unclear)',
      '- "doseText": string in plain English preserving exact numbers and ranges as written on the prescription (e.g. "24-28 units at meals", "0.75 tablet once daily", "1 injection every 14 days"). Translate non-English words (such as Swedish) into English, but NEVER convert, round, or calculate dose numbers. Leave "" if unclear.',
      '- "frequencyType": one of "fixed_times", "every_n_days", "with_meals", "as_needed", or "" if unclear',
      '- "intervalDays": integer or null (only when frequencyType is "every_n_days", else null)',
      '- "timesOfDay": array of 24-hour "HH:mm" strings ONLY if explicit clock times are stated on the prescription. Do NOT guess times; leave [] if not stated.',
      '- "timeOfDayCategory": one of "Morning", "Evening", "Not stated", or "" if unclear',
      '- "pickupsLeft": integer or null (remaining pharmacy pickups/dispensings. Do NOT guess; leave null if unclear)',
      '- "expiryDate": "YYYY-MM-DD" string or null (prescription expiry date, null if unclear)',
      '- "notes": short plain English note if relevant, else ""',
      '- "confidence": object with 0.0 to 1.0 confidence scores for each field: { "name", "strength", "doseText", "frequencyType", "intervalDays", "timesOfDay", "timeOfDayCategory", "pickupsLeft", "expiryDate" }',
      'CRITICAL: Never guess doses, times, or pickup counts. If any field is unclear or missing, leave it empty/null and give it confidence 0.',
    ].join('\n');

    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: base64Pdf,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      }),
    });

    if (!anthropicRes.ok) {
      const errBody = await anthropicRes.text();
      console.error('Claude API error:', anthropicRes.status, errBody);
      return NextResponse.json({
        pdfId,
        pdfFilename: filename,
        medicines: [buildEmptyCandidate()],
        aiWarning: `Claude API returned status ${anthropicRes.status}. Your PDF is saved — please enter or correct the medicine fields below.`,
      });
    }

    const anthropicJson = (await anthropicRes.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    const rawText = (anthropicJson.content || [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
      .trim();

    // Strip optional markdown fences if model included them
    const jsonText = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(jsonText) as
      | { medicines?: Array<Record<string, unknown>> }
      | Array<Record<string, unknown>>;

    const rawList = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.medicines)
        ? parsed.medicines
        : [];

    const medicines =
      rawList.length > 0
        ? rawList.map((item, i) => sanitizeCandidate(item, i))
        : [buildEmptyCandidate()];

    return NextResponse.json({
      pdfId,
      pdfFilename: filename,
      medicines,
    });
  } catch (err) {
    console.error('Parse PDF prescription error:', err);
    return NextResponse.json(
      { error: 'Unable to process this PDF right now. Please try again.' },
      { status: 500 }
    );
  }
}
