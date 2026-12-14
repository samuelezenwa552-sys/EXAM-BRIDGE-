# v37 — Content availability (video global + material hold/release)

## Changed / added files

- SETUP_CONTENT_AVAILABILITY.sql
- SETUP_CONTENT_AVAILABILITY.md
- V37_CONTENT_AVAILABILITY.md
- src/lib/data/contentAvailability.ts
- src/lib/data/platformSettings.ts
- src/lib/data/student/materials.ts
- src/lib/data/admin/materials.ts
- src/lib/actions/student/materials.ts
- src/lib/actions/admin/materials.ts
- src/lib/actions/admin/settings.ts
- src/components/admin/MaterialsManager.tsx
- src/components/admin/SettingsForm.tsx
- src/components/admin/AdminProfileHub.tsx
- src/app/(admin)/admin/profile/page.tsx
- src/components/student/MaterialsViewer.tsx
- src/components/student/DownloadsClient.tsx
- src/app/(student)/subjects/[slug]/topics/[topicId]/page.tsx
- src/app/(student)/dashboard/page.tsx
- src/app/(public)/page.tsx

## Behaviour

- Global `videos_global` hold/release (settings).
- Per-material availability held/released.
- New uploads default held.
- Existing materials one-time released via SQL marker.
- Signed URL + Cloudflare gated server-side.
- Student Coming Soon / ON HOLD UI.
- Downloads online access check; no IndexedDB purge.
