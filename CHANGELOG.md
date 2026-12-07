# Changelog

## Production cleanup
- Removed all `src/lib/mock` data and imports
- Removed client-side CBT scoring (sessionStorage)
- All student and admin pages read/write Supabase
- CBT take flow with server-side scoring
- Material viewers (video/PDF/image)
- Progress write-back
- Payment receipt upload + signed URLs for admin
