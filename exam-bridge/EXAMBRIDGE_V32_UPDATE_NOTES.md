# ExamBridge V32 — UI, referrals, notifications and CBT update

This is a full source replacement package based on the supplied ExamBridge project archive.

## Included changes

- Landing page: removed the introductory paragraph under the hero heading, updated the heading to “Ace JAMB Academy with focused practice”, made the hero registration card colourful, moved the existing hero image directly after it, and redesigned “What We Do / Your Learning Toolkit” with bright blue, green, yellow and red feature cards.
- Referral settings: added the subsequent-subscription commission switch (OFF by default), a client-side save flow with success/error feedback, and server-side setting-save error handling.
- Referral rules: master/student/agent switches are checked during referral attribution and commission creation; agent application availability is checked during both agent signup and student-to-agent application; historical profiles and records are retained; commission generation for subsequent approved payments is controlled by the new switch.
- Payout controls: minimum withdrawal and minimum successful referral requirements remain server-enforced; the minimum requirements are shown in the referral dashboard; partial and bulk payout settings are checked during payout preparation.
- Notifications: admin can target students, agents, or both; recipient IDs are deduplicated; dual-role users see the same notification record in both dashboards; reading a notification updates the shared record. Agent-only accounts have an agent notifications page and agent-only signup now uses the `agent` profile role, while existing students who apply as agents retain student access.
- CBT: examinations are grouped into General CBT and subject sections with topic-specific CBTs nested under each subject.
- Topic page: the existing summary image is now a prominent topic cover, opens in a full-screen image viewer, and is separate from Materials; the description card has larger, stronger typography and a coordinated colour treatment.
- Passkey typing compatibility: adjusted the WebAuthn user ID byte-array construction to satisfy the current TypeScript definitions without changing its value.

## Required Supabase migration

Before enabling subsequent-subscription commissions, review and run `SETUP_V32.sql` in the Supabase SQL Editor. It adds the setting with a default of OFF and removes the old one-commission-per-referred-student uniqueness restriction while retaining one commission per payment.

Back up the database before applying any migration. Do not rerun older setup scripts over a live database unless their own instructions explicitly require it.

## Apply the source update

1. Back up the current ExamBridge project folder.
2. Extract this ZIP into the existing project folder and allow the updated files to replace their matching counterparts.
3. Keep your existing `.env.local` and Vercel/Supabase environment variables. This ZIP intentionally does not contain private environment files, `node_modules`, `.git`, or `.next` build output.
4. Run `npm ci` (or `npm install` if your local lockfile is not in sync).
5. Apply `SETUP_V32.sql` in Supabase after reviewing it.
6. Run `npm run build` locally before deploying.

## Verification status

- TypeScript: `tsc --noEmit` passed in the available build environment.
- ESLint: all files changed for this update passed with no reported errors or warnings.
- Production build: could not be completed in this Linux build environment because the archive contains the Windows Next.js SWC binary, while the Linux SWC package was not present and network access to download it was unavailable. Run `npm ci` and `npm run build` on the Windows development machine to install/use the correct platform binary and complete the production build.
- Live Supabase integration tests: not run because this environment does not have the project's private Supabase credentials or production database connection.

No production database data was accessed or modified while preparing this ZIP.
