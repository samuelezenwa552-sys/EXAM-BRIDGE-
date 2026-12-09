# Content availability — setup

## 1. Run SQL (required once)

1. Open Supabase → SQL Editor.
2. Paste `SETUP_CONTENT_AVAILABILITY.sql`.
3. Click **Run**.

This will:

- Add `materials.availability` (`held` | `released`).
- One-time mark existing materials as **released** (so current PDFs stay available).
- Insert `settings.videos_global = hold` if missing (does not overwrite later changes).
- Record migration id `content_availability_v1` so re-runs never re-release held items.

## 2. Deploy app code

Extract the ZIP over the project, commit, push. Vercel builds.

## 3. Launch configuration

| Control | Launch value |
|---------|----------------|
| Admin → Profile/Settings → **Video lessons (all students)** | **HOLD** |
| Existing PDFs/docs | Released by migration |
| New uploads | On hold until you Release |

## 4. Releasing videos later

1. Upload videos (they start **On hold**).
2. On each topic materials row, click **Release**.
3. When ready for students, set global **Video lessons** to **RELEASE**.

Global HOLD always blocks all video play.

## 5. Offline note

Cached downloads are not purged. Online, open checks the server. Offline, previously saved files may still open until the device is online again.
