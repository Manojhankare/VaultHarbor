# Sync

## Model

Single encrypted blob per user, monotonic `revision`, optimistic locking via `base_revision` in `PUT /vault` body.

## Client flow

### On login

1. Register device
2. `GET /vault` (404 = empty vault)
3. Store encrypted blob in IndexedDB

### On change

1. Modify decrypted vault locally
2. Encrypt with the DEK and persist the new ciphertext plus a pending marker in IndexedDB
3. Return success to the UI; debounce rapid edits for about 300 ms
4. Serialize `PUT /vault` calls using the exact durable payload, base revision,
   account owner, and mutation ID stored with that pending change
5. Complete an accepted upload with one IndexedDB compare-and-swap transaction:
   clear only the mutation that was sent, or preserve newer ciphertext and rebase
   it to the accepted server revision

Edits that arrive during an in-flight PUT remain pending and trigger one follow-up
PUT with the newest ciphertext. Bulk delete and restore mutate all selected items
locally and schedule one upload.

### Poll

`chrome.alarms` every ~1 minute → upload pending local ciphertext first. Only
when nothing is pending does `GET /sync?since_revision=N` fetch a newer server
vault. Remote data is fetched and decrypted first, then applied under the local
mutation coordinator only after account, pending state, and revision are
rechecked. Stale responses are discarded. The sync response also carries
`has_vault`; `false` propagates a remote deletion even though its revision is
`0`.

## Conflicts (409)

1. Fetch latest server vault
2. Merge per-item last-write-wins on `updated_at`; tombstones win ties
3. If `wrapped_vault_key` changed and local DEK cannot unwrap → lock vault (master password changed elsewhere)
4. Surface conflict to user (full-screen vault **Resolve** banner; `RESOLVE_CONFLICT` keep local / keep remote); never silently discard credentials

Concurrent uploads from this extension are single-flight. If a 409 decrypts to
the same item contents on both sides, the client adopts the server revision and
clears the warning automatically. Real item differences still require a user
choice. A changed wrapped key is checked first and remains a master-password
change, never an identical-content auto-resolution.

Conflict snapshots are account-owned and replaced atomically, so an old dialog
cannot clear a newer conflict. If a 409 is followed by a 404, the client records
an empty remote side: Keep Remote wipes local state, while Keep Local recreates
the vault from base revision `0`.

## Offline

Changes are durably queued in the IndexedDB `pending` store before the UI reports
success. Popup and full-vault status update when background sync completes.
Pending ciphertext is flushed before login downloads a server copy; pending rows
are account-owned to prevent cross-account upload. Login identifies the target
account before replacing active tokens. Account or API-server switches are
refused while durable changes belong to another or unknown owner, and late
results from an invalidated auth session cannot update local state.
Expired-token retries are bound to the captured account generation and are not
resent if refresh resolves after an account transition.

Local mutation failures restore the prior in-memory vault. Reset suspends and
drains uploads, then runs under the same mutation coordinator and clears vault,
pending changes, and conflicts in one IndexedDB transaction.

## Idempotency

Each distinct local payload receives one `client_mutation_id`. Timeout, restart,
and other retries reuse that stored ID and exact ciphertext. A repeated-ID
response is accepted as synced only when its ciphertext matches the sent
payload; otherwise it enters normal semantic conflict comparison.
