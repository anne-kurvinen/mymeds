# MyMeds

A small, calm, mobile-first web app for tracking medicines, doses, pharmacy pickups, and prescription renewals.

## Features (v1)
- **Email & password accounts** with per-account private storage (`.data/`, gitignored).
- **Today**: Overdue (red) and due-within-14-days (amber) pickup & prescription renewal reminders, plus a clean overview list of all medicines and exact doses.
- **Add prescription (PDF)**: Upload a prescription PDF for server-side Claude API extraction into an editable confirmation form with per-field confidence indicators.
- **Medicines**: Desktop table and mobile cards showing Medicine, Dose, Time of day, Pickups left (with next pickup date), and Renewal date.
- **Medicine detail**: Full editable fields, pickup countdown & history, interval next-due date, and private PDF viewer.
- **Settings**: Account info, sample data helper, and sign out.

## Getting Started

```bash
npm install
cp .env.example .env.local
# Optional: add your ANTHROPIC_API_KEY in .env.local for Claude PDF extraction
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Privacy note:** Account data and uploaded prescription PDFs are stored locally under `.data/` and are excluded from Git via `.gitignore`.
