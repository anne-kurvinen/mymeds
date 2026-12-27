# MyMeds

A small, calm, mobile-first web app for tracking medicines, doses, pharmacy pickups, and prescription renewals. No login required—all medicines and prescription PDFs stay privately in your browser.

## Features (v1)
- **No login required:** Saves medicines and pickup logs locally in `localStorage` and uploaded prescription PDFs in `IndexedDB` (with JSON Export/Import in Settings).
- **Today:** Overdue (red) and due-within-14-days (amber) pickup & prescription renewal reminders, plus a clean list of all medicines and their exact doses.
- **Add prescription (PDF):** Upload a prescription PDF for server-side Claude API extraction into an editable confirmation form with per-field confidence indicators.
- **Medicines:** Desktop table and mobile cards showing Medicine, Dose, Time of day, Pickups left (with next pickup date), and Renewal date.
- **Medicine detail:** Full editable fields, pickup countdown & history, and private PDF viewer.
- **Settings:** Storage overview, sample data helper, JSON backup export/import, and clear data.

## Deploying to Vercel

1. Import this repository at [vercel.com/new](https://vercel.com/new).
2. *(Optional)* Add `ANTHROPIC_API_KEY` in **Project Settings → Environment Variables** to enable automatic Claude PDF prescription extraction.
3. *(Optional)* Add `RESEND_API_KEY` (and `RESEND_FROM_EMAIL`) to enable 1-click direct emailing of the Medication List PDF to a doctor's office (without it, the app downloads the PDF and opens your email client automatically).
4. Click **Deploy**—no database setup required.

## Running Locally

```bash
npm install
cp .env.example .env.local
# Optional: add ANTHROPIC_API_KEY in .env.local for Claude PDF extraction
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
