# ExamBridge Independent Agent Portal — Installation

## Included
This update adds the dedicated Agent Portal routes, responsive navigation, independent registration fields, student-to-agent application flow, account details, referral link, referrals, earnings, withdrawals, notifications and private receipt viewing.

## Important order
1. Back up your Supabase database.
2. Open `SUPABASE_AGENT_PORTAL_MIGRATION.sql` and review it.
3. Run the complete script in Supabase SQL Editor.
4. Confirm it completes with `COMMIT`.
5. Deploy the updated source to your own environment only after reviewing the ZIP.

The migration is additive. It does not reset the database or change a user's `profiles.role` to `agent`. Agent membership remains in `referral_profiles`.

## Environment variables
The application already expects these values (keep your existing values; do not put service-role credentials in browser variables):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only; required by trusted agent registration and admin operations)
- `NEXT_PUBLIC_SITE_URL` (used to build referral links; production URL should be `https://exam-bridge-one.vercel.app` if that remains your live domain)

No new third-party service or paid API is introduced.

## Registration and account flow
- New agent registration creates one Supabase Auth user and a `referral_profiles` agent membership with `pending` status.
- Existing students apply using their existing authenticated user ID.
- The student/admin identity role is not changed.
- Sign-in routes accounts with agent membership to `/agent/dashboard`.
- Pending/rejected/suspended applications do not receive active referral links or withdrawal privileges.
- Bank details are added later through an administrator-reviewed change request.

## Receipt storage
The migration ensures `referral-receipts` is a private bucket and adds own-folder read access. Administrator-uploaded receipt object paths must use the agent UUID as the first folder segment, for example:
`<agent-user-uuid>/<payout-id>/receipt.pdf`

## Validation
Run `npm ci`, then `npm run build`. The live Supabase email-confirmation, RLS, storage and real payment-provider flows must still be tested in your own Supabase/Vercel environment. Do not treat a local build as proof of those live integrations.

## Notes
- The existing admin referral screens and commission configuration are retained.
- Commission rates are read from existing referral settings; this update does not set a new rate.
- Payment confirmation remains dependent on the existing trusted payment verification path.
- Review the migration against any live schema drift before applying it. Never paste secrets into source files.
