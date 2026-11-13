# Wager result notifications

`functions/resolve-wagers` is the maintained version of the resolver archived under
`TestData/2026/functions`. The historical export is unchanged. It settles matches
using the existing `resolve_match_wagers` RPC, then sends queued win/loss push alerts.

## Enable on the current Supabase project

1. Apply `migrations/20261113000000_wager_notifications.sql` once through the
   Supabase SQL editor (or your existing migration workflow). It expects the existing
   `point_wagers`, `push_tokens`, and `resolve_match_wagers` objects. It is an additive
   migration, not a full database bootstrap. Historical results are not backfilled.
2. Deploy `resolve-wagers` from this directory's function source using the Supabase
   CLI from the repository root: `supabase functions deploy resolve-wagers` after
   linking the intended project. Keep JWT verification enabled. Existing
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `TBA_API_KEY` secrets are required.
   If Expo push security is enabled, also configure `EXPO_ACCESS_TOKEN`.
3. Confirm the project's scheduled invocation of `resolve-wagers` is active, ideally
   every minute, and authenticates with a server credential. The archived cron export
   is **inactive**; this change does not enable it or reuse the archived project.
   The job must keep running even with no pending wagers for retries/receipt checks.
4. Test with an installed development/production build on a physical device, signed
   in with notifications allowed. The app registers one Expo push token per account.
   Expo Go and web intentionally do not register tokens in this app.

After a new wager changes from pending to won/lost, its database transaction inserts
one queue row. The worker claims up to 20 due rows per run using a five-minute lease.
Wins show the payout credited (not net profit); losses show the already-deducted stake.
Ties retain the existing resolver behavior and do not produce a win/loss alert.

Expo ticket IDs are stored and receipts checked after 15 minutes. Transient failures
retry after five minutes; an expired lease can be reclaimed. Invalid device tokens
are removed only if the account still has that exact token. Accounts without a
registered token are skipped. `completed_at` means processing has ended; inspect
`last_error` to distinguish successful delivery to APNs/FCM from skipped/failed jobs.
Neither Expo nor the device guarantees an actual display. As with most push APIs,
a crash after Expo accepts a send but before its ticket is saved can cause a duplicate
on retry; routine repeated resolver runs do not resend accepted tickets.

The new queue and claim RPC are service-role-only. No client credentials or UI changes
are needed. Do not put server secrets in `EXPO_PUBLIC_*` variables.

## Verify

- `npm test --prefix Frontend -- --watch=false` tests win/loss messages, ticket/receipt
  handling, network retries, invalid tokens, and missing-device behavior.
- `npx deno check supabase/functions/resolve-wagers/index.ts` checks the Edge Function.
- After deployment, settle a test wager and inspect `wager_notifications`: the payout
  and token should match that user, and `ticket_id` should be populated. Check the
  receipt and function logs on a subsequent run. Reinvoke to confirm no duplicate.

Reference: [Expo push delivery](https://docs.expo.dev/push-notifications/sending-notifications/),
[Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations).

The isolated database test uses PGlite (Postgres in WASM); it never connects to the
hosted project. To run it from the repository root without adding app dependencies:

```sh
npm install --prefix /tmp/scouting-wager-sql-check --no-save --no-package-lock @electric-sql/pglite
NODE_PATH=/tmp/scouting-wager-sql-check/node_modules node supabase/tests/wager_notifications.cjs
```

This checks the actual migration's trigger, transactional rollback, payouts,
no historical backfill, deduplication, claim leases, completed jobs, and client permissions.
