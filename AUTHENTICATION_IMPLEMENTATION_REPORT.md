# Authentication Implementation Report

- **Active Live Method:** Genuine Supabase Auth **Email + Password** (`src/pages/AuthGatePage.tsx`) with Sign In, Register (forces `student` role via DB trigger `handle_new_user()`), Forgot/Reset Password, Show/Hide password, and persistent sessions.
- **Unified Login Edge Function (Prepared):** `supabase/functions/resolve-login/index.ts` provides secure server-side resolution of Email, normalized Mobile Login (`mobile_login`), or case-insensitive Username (`username`) into Supabase `signInWithPassword`, returning a generic `"Invalid login credentials."` error to prevent account enumeration and keeping `SUPABASE_SERVICE_ROLE_KEY` strictly server-side.
- **No Paid / SMS Services:** Zero SMS OTP or paid providers enabled. Mobile numbers remain optional alternative login identifiers only and are never used for password recovery.
