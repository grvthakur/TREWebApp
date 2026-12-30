# Profile & Account Management Report

**Date:** 2026-12-29
**Migration Applied:** `supabase/migrations/006_profile_username_and_prefs.sql` (live on `dxcpkrzziheksltobika`)

## Implemented Capabilities
- **Complete Edit Profile Workflow (`src/pages/ProfilePage.tsx`):** Display name, full name, unique username, optional mobile login identifier, date of birth, gender, short biography, teaching level, daily study hours, theme, preferred language, Save/Cancel, unsaved-changes guard, validation messages, and success/error banners.
- **Unique Username System:** Case-insensitive unique index (`idx_profiles_username_lower_unique`), format constraint (`^[a-zA-Z0-9_.]{3,30}$`), and DB trigger blocking reserved usernames (`admin`, `root`, `system`, `support`, `bpsc`, `tre`, etc.). Updating a username never changes the Supabase Auth UUID or student progress.
- **Last-Admin Protection Trigger (`protect_last_admin()`):** Prevents deleting or demoting the sole authorized administrator row in `public.user_roles`.
- **Private Avatar Storage:** `256×256` JPEG upload/replace/remove inside private bucket `avatars/<uid>/avatar.jpg`, automatic 50-minute signed URL renewal, and offline local cache fallback.
- **Header Account Dropdown (`src/components/AccountDropdown.tsx`):** Avatar/initials, display name, links to My Profile, Settings, Learning Preferences, Theme Switcher, Sync & Backup, Help, Sign Out, ESC/click-outside dismissal. Admin badge & view switcher render exclusively for the verified administrator.

## Honest Remaining Note
- Unified login with **Mobile Number + Password** or **Username + Password** requires a server-side Supabase Edge Function to resolve identifiers securely without exposing public lookup endpoints or risking account enumeration. Verified **Email + Password** authentication is fully active today. No SMS OTP or paid service is enabled.
