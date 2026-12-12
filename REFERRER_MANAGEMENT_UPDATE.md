# ExamBridge Referrer Management Update

## Included changes
- Renamed the admin navigation item and workspace to **Referrer Management**.
- Added clickable agent-status summary cards and filters for pending, active, rejected and suspended agents.
- Added a pending-agent applications shortcut to the admin dashboard.
- Expanded the agent detail workspace with referred-student status, commission history, payout history, bank details and bank-change/initial-bank approval controls.
- Added individual selection and Select All for unpaid eligible student commissions. The UI explains that registration or an unconfirmed subscription is not eligible.
- Replaced multi-step payout preparation with a database transaction that reserves all selected commission rows and creates their payout items together.
- Replaced payout completion with a database transaction that records the receipt and transaction reference, marks the payout and its commissions paid, updates the agent's paid total and sends the agent a notification.
- Added the students covered by each payout receipt to the agent's receipt history.
- Added an admin setting for subsequent-subscription commissions. It is OFF by default. By default, only the first admin-confirmed subscription payment for a referred student can earn a commission.

## Required Supabase migration
Run `EXAMBRIDGE_REFERRER_COMMISSION_UPDATE.sql` once in the Supabase SQL Editor before deploying this code. It adds the first-subscription marker, safely backfills existing commissions, allows future renewal commissions only when enabled, and creates the transactional payout RPC functions used by the updated app.

The migration does not reset tables or delete referral, commission, payout or student records. It removes the previous unique-per-student commission constraint and replaces its protection with a unique first-subscription marker plus the existing unique payment constraint.

## Deployment
1. Extract this ZIP over your local ExamBridge project, replacing files when prompted.
2. Run the SQL migration in Supabase.
3. Run `npm ci` and `npm run build` from the project folder.
4. Review the changes, then commit and push to `main` to deploy through Vercel.

## Important commission rule
A referral is attributed when a student registers using an agent code/link. Registration alone does not create a commission. A commission is created only after the student's subscription payment is confirmed/approved by the admin. The first confirmed subscription is eligible. Later subscriptions are ignored unless the admin enables **Pay commission on subsequent subscriptions** in Referrer Management → Settings.

Agent commission payouts are payments to the agent, not refunds or payments to the referred student. Each payout receipt is attached to a payout batch and its selected commission/student items.

## Verification notes
- All 255 TypeScript/TSX source files passed a TypeScript transpilation/syntax check.
- A small existing WebAuthn byte-array typing incompatibility in `src/lib/actions/passkeys.ts` was corrected using `Uint8Array.from(...)`. The dependency environment was incomplete after package cleanup, so a final full-project type check could not be completed here.
- `next build` could not complete in this environment because the Linux SWC binary was not present and the environment could not reach npm to download it. Run the build locally after extraction as part of your normal deployment check.
