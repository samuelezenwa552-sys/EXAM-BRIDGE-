# ExamBridge referral and agent-admin workflow fixes

This update fixes the admin and agent referral workflow at the application-code level.

## Changes
- Admin dashboard statistic cards now open their matching admin workspaces (Students, Subscriptions, Payments, Subjects).
- Agent applications are linked from both the applicant name and an explicit **View application** action.
- Agent application listing and detail queries no longer silently turn database errors into empty results. The referral-management route now shows a readable error and retry action.
- Agent approval/rejection/suspension now verifies that a matching agent row was actually updated before reporting success. Successful changes refresh the list, detail page and dashboard.
- Applicant details are shown before approval, including submitted name/state and existing profile contact details.
- Student registration now has a manual referral-code field. A code in `?ref=...` is prefilled and remains editable.
- Referral codes are validated server-side before signup; inactive, invalid or disabled codes are rejected rather than displayed as successfully applied.
- Referral attribution write failures are logged and surfaced instead of being silently ignored.
- Agent dashboard now lists referred students with registration date, code and referral status.

## Database / SQL
No new database columns, tables, policies or functions are introduced by this code patch. **Do not run a new SQL migration for this patch.** Existing referral tables and columns are used.

The previously supplied `EXAMBRIDGE_REFERRER_COMMISSION_UPDATE.sql` is retained as part of the existing project files; this update does not require rerunning it.

## Install
1. Back up your current project folder.
2. Extract this ZIP and replace the project files with the extracted files. Do not overwrite your `.env.local`.
3. Run `npm ci`.
4. Run `npm run build`.
5. If the build succeeds, commit and push using your normal Git workflow. Vercel will deploy from GitHub.

Keep your existing Supabase and Vercel environment variables. Never put the service-role key in client-side code or commit `.env.local`.

## Verification note
TypeScript validation (`tsc --noEmit`) passed in the preparation environment. A full Next.js production build could not be run here because the environment lacked the platform-specific Next.js SWC binary and network access to download it. Run `npm ci` and `npm run build` on your Windows machine before pushing.
