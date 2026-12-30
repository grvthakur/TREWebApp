# Admin Access Control & Role-Based UI Security Report

**Date:** 2026-12-29
**Supabase Project:** `dxcpkrzziheksltobika` (`eu-west-1`)
**Workspace:** `D:\Learnings\TRE_English_Academy`

## 1. Exclusive Verified Administrator Account
Live query executed against `auth.users` JOIN `public.user_roles` JOIN `public.profiles`:

| Field | Value |
|---|---|
| Email | `thakurg457@gmail.com` |
| Supabase Auth UUID | `17f00316-a14b-4eb2-b206-e197065a46a9` |
| Email Verified At | `2026-12-29 13:43:42.338595+00` |
| Display Name | `thakurg457` |
| Role (`public.user_roles`) | `admin` |

**Audit Result:** `thakurg457@gmail.com` is the **sole administrator** in the live database. Zero unexpected admin accounts exist. No client-side email matching is used anywhere in the codebase.

## 2. Backend & Database Authorization (Live Verified)
All **27** `public` tables have `rowsecurity = true`. Live `pg_policies` inspection confirmed:
- `public.user_roles`: `Read own role` (`auth.uid() = user_id OR is_admin()`); `Admins manage roles` (`is_admin()`).
- `public.admin_audit_logs`: `ALL` restricted to `is_admin()`.
- `public.questions`, `public.mock_tests`, `public.announcements`, `public.motivational_quotes`: public reads restricted to `status = 'published' OR is_admin()`; all writes restricted to `is_admin()`.
- `public.mock_test_versions`: read restricted to published parent mocks or `is_admin()`; writes restricted to `is_admin()` + immutable trigger.
- Registration trigger (`handle_new_user()`) forces every new signup to `'student'`.

## 3. Frontend Fail-Closed Route & UI Protection
- **Lazy Loading:** `AdminPage` is dynamically imported via `React.lazy()` so student browsers never even download the Admin Portal chunk.
- **Centralized Guard (`src/components/AdminRouteGuard.tsx`):** Blocks unverified roles (`roleChecked === false`), redirects unauthenticated or student users immediately to `/` with zero flash of admin content.
- **Hidden Admin UI (`src/layouts/AppLayout.tsx`):**
  - Desktop sidebar, mobile drawer, header badge (`· Admin`), and `Admin Portal` / `Student View` toggle are **completely omitted from the DOM** for students (never disabled or locked).
  - Verified administrator gets an exclusive **Admin Portal ↔ Student View** switcher; in **Student View**, the Admin sidebar link and badge are hidden so the admin can preview the exact student experience.
- **Account Switching Invalidation (`src/App.tsx`):** `SIGNED_OUT` and user changes immediately reset `role = 'guest'`, `roleChecked = false/true`, and `adminViewMode = 'student'`, switch IndexedDB to the new UUID database, and increment `syncGeneration`.

## 4. Automated Regression Tests
Added `tests/unit/adminAccessControl.test.ts` (6 tests):
1. Fail-closed while `roleChecked === false` (zero flash).
2. Student redirected from `/admin`.
3. Unauthenticated visitor redirected from `/admin`.
4. Verified backend admin allowed to mount `/admin`.
5. Students never see `Admin CMS`, `Admin Portal`, or `· Admin` badge even if `adminViewMode="admin"` is forced.
6. Admin sees `Admin Portal` toggle in Student View (hiding `Admin CMS`) and `Student View` + `Admin CMS` in Admin mode.

## 5. Honest Remaining Limitations
- Mobile Number + Password login (without SMS OTP) is not yet enabled as a separate auth identifier; only verified Email + Password is active on Supabase Auth today.
- Live 3-account browser E2E testing (Admin + Student A + Student B) requires temporary test account passwords or user participation in a live browser.
- Static `public/data/*.json` files remain publicly readable by URL on GitHub Pages even behind the frontend auth gate.
