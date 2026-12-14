# Biometric / passkey removal

Biometric and WebAuthn login/setup UI and server actions have been removed from the active application. Student and admin email/password authentication remain unchanged. Historical SQL migration files and any existing passkey rows are intentionally retained; this update does not drop tables or delete user data. Do not run destructive SQL cleanup for passkeys as part of this source update.

The legacy local folder `exambridge-referral-payout-withdrawal-fix` is excluded from TypeScript compilation and is not active application source.
