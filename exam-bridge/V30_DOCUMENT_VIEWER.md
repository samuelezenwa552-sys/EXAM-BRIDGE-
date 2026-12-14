# v30 — In-app document / PPT viewer (no system download)

## Already in place (confirmed)
- PDF: PDFViewerSecure (in-app, IndexedDB offline)
- Video: VideoPlayerSecure (fullscreen + rotate)
- Images + topic summary_image: ImageGallery in MaterialsViewer
- Document type (PPT/Word/Excel): DocumentViewerSecure

## This update
1. `src/lib/actions/student/materials.ts`
   - Longer signed URL for `document` (3600s) so Microsoft Office Online can load the file
2. `src/components/student/DocumentViewerSecure.tsx`
   - Full-screen in-app viewer only
   - No phone/gallery download; "Save offline" = IndexedDB only
   - Office Online embed for PPT/Word/Excel (arrows / swipe inside embed)
   - Rotate phone for landscape; Escape / × / Android back closes

## Student flow
1. Open topic → document card → **Open**
2. Full-screen viewer loads (network required for PPT/Word/Excel preview)
3. Optional **Save offline** → appears under **Downloads** in the app only
4. Opening offline PPT from Downloads still needs network to render (Office formats cannot play from blob offline)

## Admin tip
- For fully offline reading, also upload a **PDF** version of the same lesson.
- PPT works best **online** inside the app.

## Not changed
- Auth, payments, CBT, subject covers, design system
