# Exam Bridge upgrade — subject covers, documents, landing green, PWA update

## Manual Supabase steps (owner)

1. SQL Editor → run `SETUP_SUBJECT_COVER.sql`
2. SQL Editor → run `SETUP_MATERIALS_DOCUMENTS.sql`
3. Confirm `covers` bucket still exists (from SETUP_V25); no new bucket required
4. Redeploy app after merging code

## Behaviour notes

- Subject covers: path in `subjects.cover_url`, objects under `covers/subjects/{id}/...`
- Documents: `materials.type = 'document'`, stored in `materials` bucket (PDF still uses `pdfs` when type pdf)
- Student opens PPT/Word/Excel via signed URL (download/open); PDF keeps in-app viewer
- PWA: service worker cache `eb-v31-1`; refresh banner when new SW waiting; IndexedDB not cleared
