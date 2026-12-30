# Backup and Recovery Guide — TRE English Academy V2

## Student Local Backups
1. Open **Settings & Backup** (`/#/settings`).
2. Click **Export Backup JSON** — downloads a versioned `schemaVersion: 1` JSON containing profile, attempts, mock attempts, bookmarks, notes, completed lessons/tasks, vocabulary SM-2 progress, and study sessions.
3. To restore on the same or another device, click **Import Backup JSON** and select the file. Payload schema is validated before restoring.

## Destructive Action Protection
- **Reset All Progress** requires explicit confirmation dialog.
- Signing out from Supabase does **not** delete local study progress.

## Admin Content Backups
- Keep a periodic export of `public/data/` and Supabase SQL dumps (`pg_dump` or Supabase Table Editor CSV exports) in offline storage.
- Never rely solely on browser storage for irreplaceable academic data.
