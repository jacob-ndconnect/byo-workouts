# Sync plan

Local-first sync between the phone app and the existing web database. This document is the design. Implementation waits for a later go-ahead.

## Goal and decisions

The phone stays local-first. Every log writes to SQLite first. Logging never waits on the network. After a local write, the app syncs with the same Supabase Postgres the web app already uses.

| Topic                  | Choice                                         |
| ---------------------- | ---------------------------------------------- |
| Device source of truth | Phone SQLite                                   |
| Sync target            | Existing `workout-tracker` / Supabase Postgres |
| Auth                   | Same email/password account as the web app     |
| Conflicts              | Newest `updated_at` wins                       |
| Phone                  | Local-first, automatic sync, plus **Sync now** |
| Web                    | Online-only. Keeps reading Postgres            |

This is a dogfood shortcut relative to BYO Phase 7 in [`BUILD_PLAN.md`](BUILD_PLAN.md) (self-hosted API, QR pairing, OAuth). Keep the remote-adapter seam: base URL plus a token provider. Screens stay unaware of which backend is connected, so Phase 7 can replace this backend later.

Unsigned-in use stays the default. Local mode keeps working with no account.

## Architecture

The phone never talks to Postgres directly. A thin API on the web app maps the public record shape, hides `user_id`, and applies last-write-wins in one place.

```mermaid
flowchart LR
  PhoneUI[Phone UI] --> SQLite[SQLite]
  SQLite --> SyncEngine[Sync engine]
  SyncEngine -->|"Bearer token"| SyncAPI["workout-tracker /api/sync/*"]
  SyncAPI --> Postgres[(Postgres)]
  WebUI[Web UI] --> Postgres
```

If sync fails, the set is already saved on the phone.

## Protocol

Three endpoints on `workout-tracker`:

1. `GET /api/sync/status` — `schema_version` and capabilities. The phone refuses to sync on a mismatch and says what to update.
2. `GET /api/sync/changes?since=` — every collection, including tombstones. Current web reads hide `deleted_at`. Sync cannot.
3. `POST /api/sync/push` — batch upsert. The server keeps client `id`, `created_at`, and `updated_at`. If the stored row is newer, that row is ignored.

The pull cursor is a server `sync_seq` (additive column), not `updated_at` alone. Two edits in the same millisecond, or a phone clock that is behind, would otherwise skip rows. Conflict checks still use `updated_at`.

Push order follows foreign keys:

1. `exercises`
2. `routines`
3. `routine_days`
4. `routine_day_exercises`
5. `workouts`
6. `sets`
7. `defaults`

Soft-deleted parents stay in the table so children still resolve.

## One sync pass

1. Pull remote changes since the last cursor.
2. Apply each row locally if its `updated_at` is newer, or the local row is missing.
3. Push local rows with `updated_at` after the last successful push.
4. Save the new cursor and last-synced time.

Automatic triggers: app comes to foreground, network returns, and a short debounce after local writes. **Sync now** on Connection runs the same pass.

## Phone work

Current seams:

- [`src/data/repository.ts`](../src/data/repository.ts) — add `applyRemote` so pulled rows keep their original timestamps. `create` and `update` always bump `updated_at`, which would make every pull look like a new local edit.
- Local `sync_state` table for the pull cursor and last-push time. Device-only. Excluded from export.
- [`src/app/(tabs)/settings/connection.tsx`](<../src/app/(tabs)/settings/connection.tsx>) — replace the local-only stub with signed-in email, last synced time, last error, **Sync now**, and sign out.
- Store the Supabase session in the iOS Keychain (`expo-secure-store`). The remote adapter receives a token provider. Screens never see Supabase.
- The phone needs the deployed web URL. Localhost on the Mac does not work from a physical device.

UI still goes through the repository. After a successful pull, refresh whatever is on screen.

## Web work

Current seams:

- First `app/api/` routes. Auth accepts `Authorization: Bearer <access_token>` as well as the existing cookie session.
- [`middleware.ts`](../../workout-tracker/middleware.ts) currently redirects every unauthenticated request to `/login`. `/api/sync/*` must return 401 JSON instead.
- Additive `sync_seq` on each record table, bumped on every insert, update, and soft-delete. Server actions that set `updated_at` must also bump `sync_seq` so a web edit is visible on the next phone pull.
- Keep leftover PWA columns (`type`, `logged_field_defs`) as internal. The API speaks the RN record shape.
- [`lib/db/replaceAll.ts`](../../workout-tracker/lib/db/replaceAll.ts) currently hard-deletes every row. After sync exists, that would drop tombstones and desync the phone. Change import to soft-delete missing rows, or treat a full import as a new generation the phone must re-pull from scratch.
- File export can keep omitting tombstones. The sync pull cannot.

## First sync

Phone and web already share ids from the Everything import. First connect should not `replaceAll`. Pull from cursor `""`, merge, then push anything the phone has that the server lacks. Same ids plus same timestamps are a no-op.

## Prerequisite

This repo stamps schema `1.2` ([`src/core/schemaVersion.ts`](../src/core/schemaVersion.ts)). The phone logs export was `1.3`. Before writing sync, confirm what `1.3` changed on the installed app. If the record shape is the same, treat `1.3` as compatible. If fields were added, land that migration in both apps first.

## Build order

1. Reconcile schema `1.2` vs `1.3`.
2. Web: `sync_seq`, Bearer auth, `/api/sync/status|changes|push`, last-write-wins tests.
3. Phone: `applyRemote`, `sync_state`, remote client, merge tests (edit, delete, clock tie, missing parent).
4. Connection sign-in, automatic sync, **Sync now**.
5. Dogfood: log on the phone, confirm on the web; edit on the web, confirm on the phone; delete on one side, confirm it stays gone.

## Out of scope

- QR pairing
- Making the web app local-first
- Realtime subscriptions
- Android
- Dropping the leftover `workout_logs` table
