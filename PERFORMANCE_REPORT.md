# Performance Report (V4.1)

- **Lazy Data Loading:** The 4,794 MCQs are split into 12 lazy JSON chunks loaded on demand rather than bundled into the main JS entry.
- **Direct PDF Generation:** `jspdf` + `jspdf-autotable` run entirely client-side with zero server cost. Built-in Helvetica avoids downloading multi-megabyte Unicode web fonts on every export.
- **Avatar Optimization:** Client-side canvas crops and compresses profile photos to `256×256` JPEG (quality `0.82`) before saving locally and uploading to private Supabase Storage.
- **Production Build:** `vite build` passes cleanly with TypeScript strict mode (`tsc --noEmit`). Note: Vite reports a chunk-size advisory for large libraries (`xlsx`, `jspdf`, `recharts`); route-level code splitting can further reduce initial bundle size if desired in V4.2.
