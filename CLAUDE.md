# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Family caregiver coordination app: families organize care for an aging/ill relative in a shared "care circle" (one care recipient + invited members). Multi-user shared state is the core value — all data lives in Supabase, never on-device only.

One Expo codebase (SDK 57, Expo Router, TypeScript) targets iOS, Android, **and web** — there is no separate web app. Backend is Supabase: Postgres + RLS, Auth, Storage, Realtime, Edge Functions. Development runs against a local Supabase stack in Docker; the cloud project (planned region: `eu-central-1` for GDPR) doesn't exist yet.

MVP features in build order (each must work end-to-end before the next): 1. auth ✅ 2. circles & invites ✅ 3. shared calendar + ICS feed 4. medications + reminders 5. tasks 6. document storage 7. family update feed 8. notifications (push plumbing lands with #4 via Expo Push; #8 wires remaining types). Out of scope for v1: payments, AI, hardware integrations.

Product constraints that shape decisions: reliability over feature count (competitors fail on broken sync/accounts, not missing features), infra cost must stay ~$25/month at launch, international from day one.

## Commands

```bash
npx supabase start          # start local backend (Docker must be running)
npm run web                 # dev server for web; press 'a' for Android
npm run db:reset            # re-apply all migrations (wipes local data)
npm run db:types            # regenerate src/types/database.ts from schema
npx tsc --noEmit            # typecheck
npx eslint . --no-cache     # lint (expo lint uses a stale cache)
```

No test framework is set up yet. Verification is done by exercising flows end-to-end: browser preview against the running local backend, direct REST calls with a user's JWT for RLS checks, and `docker exec supabase_db_caregiver psql -U postgres -d postgres -c "..."` to inspect rows.

Local services: API `:54321`, Postgres `:54322`, Studio `:54323`, Mailpit (captured emails) `:54324`. Client env comes from `.env` (`EXPO_PUBLIC_SUPABASE_URL/ANON_KEY`); values from `npx supabase status`.

Schema-change loop: edit/add migration in `supabase/migrations/` → `npm run db:reset` → `npm run db:types`. Nothing is deployed yet, so editing existing migrations is fine. Changes to `supabase/config.toml` need `npx supabase stop && npx supabase start`.

## Architecture

**Security lives in Postgres, not the client.** Every care-data table carries a `circle_id`; RLS policies keyed on `circle_members.role` (`owner`/`editor`/`viewer`) are the single source of truth. UI role-gating is convenience only — always verify a policy denies the operation via direct API call. Conventions in `supabase/migrations/20260708000003_circles.sql`:

- Policy helpers (`is_circle_member`, `member_role`, `shares_circle_with`) are `security definer` functions so policies don't recurse into RLS.
- Multi-step sensitive operations are `security definer` RPCs (`create_circle`, `accept_invite`, `delete_account`) with `revoke execute ... from public, anon` + explicit grant; tables written only by RPCs get no insert policy at all.
- **Gotcha: Supabase no longer auto-grants table privileges.** Every new table needs explicit `grant select, ... on public.<table> to authenticated;` or all queries 403 regardless of RLS.
- FK user references point at `public.profiles` (1:1 with `auth.users`, auto-created by trigger) when the client needs to embed display names via PostgREST.
- GDPR: circle creation records an Article 9 consent row in `consent_records`; account deletion cascades from `auth.users` via `delete_account()` RPC.

**Routing** (`src/app/_layout.tsx`): `Stack.Protected` gated on Supabase session from `AuthProvider` — `(app)` group when signed in, `(auth)` when not, `invite/[token]` reachable in both states. Invite links for signed-out users stash the token (`src/features/circles/pending-invite.ts`); the home screen consumes it after auth and resumes the join flow. Auth success never navigates manually — the session listener flips the guard.

**Data layer**: react-query hooks in `src/features/<feature>/api.ts` wrapping the typed Supabase client (`src/lib/supabase.ts`, `createClient<Database>`). Mutations invalidate query keys; no other client-side state management.

**i18n**: every user-visible string goes in `src/locales/en.json` and through `useTranslation()` — no hardcoded UI strings, English-only content is fine. Dates/numbers via `Intl` with `i18n.language`.

**UI**: themed primitives in `src/components/` (`ThemedText`, `ThemedView`) + `src/components/ui/` (`Button`, `TextField`, `Checkbox`); colors/spacing from `src/constants/theme.ts`. Use `confirmAction` from `src/lib/confirm.ts` for destructive confirmations (`Alert.alert` is a no-op on web). Screens cap content width (~420–480px) so web layouts don't sprawl.

Known pre-existing lint error in `src/hooks/use-color-scheme.web.ts` (template code) — leave it.
