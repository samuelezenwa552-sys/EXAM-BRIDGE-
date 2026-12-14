# ExamBridge access, registration and admin-security update

## Scope
This release covers account access/routing, registration names, admin privilege protection and complete removal of visible fingerprint/passkey controls. It does not include Web Push/VAPID or a full UI redesign.

## Changes
- Student and agent registration collect First name (required), Middle name (optional), Surname (required).
- The server constructs and stores `full_name` from those fields to preserve compatibility with existing dashboards, reports and profile displays. Structured fields are also saved in profile/auth metadata; agent identity fields are saved in `referral_profiles`.
- State of Origin remains required for both student and direct agent registration.
- The existing agent registration welcome popup is unchanged.
- Student login and admin login no longer render fingerprint login buttons.
- Student and admin profile hubs no longer render fingerprint setup controls.
- The unused biometric UI component files can be deleted by running `REMOVE_UNUSED_FINGERPRINT_UI.cmd` from the project root. The server-side passkey implementation is retained but is no longer reachable from the UI.
- Student-only and dual-role student+agent accounts land in the Student Dashboard. Dual-role agents retain the existing Agent Portal navigation link to return to the Student Dashboard.
- Agent-only accounts (`profiles.role = 'agent'`) enter the Agent Dashboard only when the corresponding referral profile is an active agent. Admins enter the Admin Dashboard.
- The existing `/agent/account` page is retained; it already displays the agent's name, email and phone. No duplicate profile page was created.
- SQL adds structured name columns and a database trigger/RLS policy guard that blocks ordinary users from assigning or changing administrator privileges.

## Installation
1. Back up the project folder.
2. Extract this ZIP into the project root, preserving folders and allowing matching files to be replaced.
3. Run `REMOVE_UNUSED_FINGERPRINT_UI.cmd` from the project root (double-click it or run it in CMD).
4. Open `EXAMBRIDGE_ACCESS_REGISTRATION_ADMIN_SECURITY.sql` in Supabase SQL Editor, review it, then run it once.
5. Run `npm ci` if needed, then `npm run build`.
6. Only after a successful build, review `git status`, commit the intended changed files and push through your normal workflow.

## Role model
- Student-only: `profiles.role = 'student'`.
- Student + approved agent: `profiles.role = 'student'`, with `referral_profiles.account_type = 'agent'` and `status = 'active'`. This intentionally defaults to Student Dashboard.
- Agent-only: `profiles.role = 'agent'`, with an active `referral_profiles` agent row.
- Administrator: `profiles.role = 'admin'`.

The SQL migration does not create, promote or demote any accounts. Existing admin/service-role operations can still perform authorized role changes. Ordinary authenticated users cannot self-promote through direct Supabase requests.

## Not included
- PWA Web Push, VAPID keys, push subscription storage or push delivery.
- Full visual redesign.
- Changes to in-app notifications, referral commissions, payout workflows, agent welcome popup or State of Origin requirement.

## Validation status
The patch was reviewed against the uploaded source. A production build could not be run in this packaging environment because dependency installation (`npm ci`) did not complete before the environment timed out. Please run `npm run build` locally before committing or deploying. Live Supabase behavior must be verified after applying the SQL migration; this package does not access or modify your live database, GitHub or Vercel.
