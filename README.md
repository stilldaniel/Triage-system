# Lead Triage

Reusable lead qualification app for the Koya AI Automation Developer assessment.

## Flow

CSV upload -> parsing -> cleaning -> deduplication -> signal extraction -> deterministic scoring -> recommendation -> ranked results -> CSV export.

All uploaded data is processed locally in the browser. No external AI API is required.

## Scoring

- Intent / pain: 30
- Business fit: 25
- Budget: 20
- Decision authority: 15
- Urgency: 10

### Recommendations

- Contact now: score >= 85, or score 80-84 with approved budget and near-term urgency/decision authority.
- Nurture: score 50-84 without the high-confidence contact conditions.
- Disqualify: score < 50 or explicit non-buyer signals.

## Current dataset

520 raw rows -> 507 after invalid/test/spam removal -> 495 unique usable leads after deduplication.

Current classification: 112 Contact now, 188 Nurture, 195 Disqualify.

## Run locally

```bash
npm install
npm run dev
```

Then open the local Next.js development URL and upload the supplied CSV.
