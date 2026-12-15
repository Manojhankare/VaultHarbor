# Changelog

All notable VaultHarbor project changes. Update this file with each significant release or deployment change.

## 2026-12-16 — Link back to the website

- Sign-in, unlock, setup, recovery, and the vault sidebar link to `https://vaultharbor.manojhankare.in`. The link opens in a new tab

## 2026-12-16 — Trash and recovery key

- The web vault sidebar has Trash. Deleted items stay for 90 days and can be restored. A deleted login can be viewed with the password hidden. Notes and cards stay name and type only
- Security shows whether a recovery key is set. Rotate replaces it and shows the new key once. Import, export, and signing in with a recovery key are still not in the web app

## 2026-12-16 — Inactivity sign-out

- After 15 minutes without a key press, click, or input, the web app signs out this tab only. The vault still locks sooner, at 5 minutes, or after 1 minute with the tab hidden
- The sign-out clock keeps running through lock, unlock, and vault setup, and stays off while the one-time recovery key is on screen

## 2026-12-16 — Theme-matched scrollbars

- Scrollbars in the web vault are thin, without arrow buttons, and use the theme border color in dark and light mode
- Add login is a small plus button in the vault toolbar

## 2026-12-15 — Vault list scrolls beside a fixed editor

- On a wide screen the login list scrolls inside its card, and the editor stays visible while you move through a long vault
- On a narrower screen, choosing a login scrolls the editor into view
- The login editor is tighter, with copy actions on the username and password labels, so Save stays with the fields
- Choosing a login opens a read-only view with the name, fields, and Edit and Delete actions. Edit opens the form.

## 2026-12-15 — Web vault visual system

- The web vault uses the dark navy theme by default, with a light theme stored in the browser. Sign-in, unlock, setup, recovery, and the vault share the same controls.
- Vault behavior is unchanged: local encryption, login edits, auto-lock, and clipboard clearing. Dashboard, generator, devices, and import/export are still not in this app.

## 2026-12-14 — Home page link to the web vault

- The marketing site nav, hero, and footer link to `https://app.vaultharbor.manojhankare.in` so people can sign in without the extension

## 2026-12-14 — Web vault lock and headers

- The site locks after 5 idle minutes or 60 seconds in a background tab, and hides a shown password after 30 seconds
- Deployed pages send a strict content-security policy, frame denial, `nosniff`, `no-referrer`, and HSTS. Backend and extension code are unchanged

## 2026-12-12 — Web vault prototype

- New `web/` Vite app: sign in, unlock or create a vault in the browser, and view or edit logins without the extension
- Uses the existing API and the same client-side encryption. Backend and extension code are unchanged
- Deploy is a separate static site. The API must list that site's origin on `CORS_ALLOWED_ORIGINS` before the browser can call it

## 2026-12-12 — Branded password-reset email

- Password-reset mail is a light card with a cyan-to-purple header, a three-color bar, the code as one copyable string, and links to vaultharbor.manojhankare.in and manojhankare.in
- Plain-text body and subject are unchanged, so clients that block HTML still show the code

## 2026-09-17 — Port-aware autofill for IPs and lab apps

- Autofill, popup current-site, fill-from-popup, save/update, and import duplicates compare **port** when the host is an IP, `localhost`, or either side uses a non-default port — so `http://194.163.191.46:3002` no longer offers logins saved for `:8080`
- Public sites on 80/443 are unchanged (hostname and subdomain matching, HTTPS→HTTP block)
- New saves for those hosts default the item name to `host:port`; the picker shows `host:port` under the username when there is no custom vault name

## 2026-09-17 — Faster saves and phantom conflict prevention

- Save, update, delete, and restore return after encrypted local persistence instead of waiting for the network
- Rapid mutations are debounced and serialized into one latest-vault upload; bulk delete/restore now schedule one upload for the batch
- Pending local ciphertext uploads before polling or login can replace the local vault, with account ownership guarding cross-account sessions
- Concurrent 409 responses with identical decrypted contents adopt the server revision automatically; real differences still open conflict resolution
- Sync status updates after background uploads without reloading the full authentication shell
- Vault tab counts use one list pass instead of four repeated list requests
- Local CRUD and imports are serialized through one mutation coordinator, with
  vault ciphertext and its pending marker committed atomically
- Upload completion uses a pending mutation compare-and-swap, preserving edits
  made during an in-flight request and reusing durable mutation IDs on retries
- Sync results are fenced by account/session and fetched remote state is
  revalidated immediately before application
- Recursive canonical conflict comparison now detects nested custom-field
  differences while ignoring object key order
- Typed sync events refresh only the affected UI state; stale list/detail
  responses are ignored
- Trash purge now physically removes tombstoned items, and auto-lock dialogs use
  independent pause leases
- Account transitions now use durable vault/pending/conflict ownership, and
  expired-token retries cannot resend data after the account generation changes
- Sync polling propagates remote vault deletion explicitly; 409→404 conflicts
  offer Keep Remote or recreation from base revision 0
- Failed local persistence restores the in-memory vault, while reset drains
  uploads and atomically clears vault, pending, and conflict state
- Import buffers survive MV3 service-worker restarts in browser session storage

## 2026-09-13 — Encrypted VaultHarbor backup (file)

- Security replaces the “coming soon” card with **Create backup** / **Restore backup**
- Create backup dialog matches the two-column layout: steps, password fields, and download action
- Restore backup picker matches the empty and selected `.vhbak` file states
- Import and plaintext Export use the same dialog style: file card or format choices, info note, and Cancel plus the main action
- Export dialog is compact enough that format, items, and the action buttons stay on one screen
- Vault list headers line up with the name, username, category, and updated values
- Vault list checkboxes are dark when empty and blue with a white check when selected
- Vault list column header stays pinned under the filters while the item list scrolls, with slightly bolder labels
- Vault top bar is shorter, and the synced status is a compact green-dot pill
- Downloads a password-protected `.vhbak` (AES-GCM, local only). Restore adds items; it does not replace the vault
- Other managers still use plaintext CSV/JSON. `.vhbak` is VaultHarbor-only

## 2026-09-13 — Vault search in the list toolbar

- Full-screen vault search moved from the top bar into the filter/sort row (chips left, search in the middle, sort right)
- Trash keeps the same search field; `/` still focuses it on Vault and Trash (not on Generator/Security)

## 2026-09-13 — Locked vault overlay on login pages

- If the vault is locked, focusing a login field shows the fill icon and a Bitwarden-style picker: **VaultHarbor is locked** / **Unlock to autofill this site**
- Unlock opens the extension popup (or a small unlock window), not a master-password form on the website
- After unlock, the page overlay refreshes to matching logins; the toolbar tooltip reads **VaultHarbor — vault locked** while locked
- Unlocked sites with no saved login are unchanged (no icon)
- **Keep unlocked this session** is checked by default on unlock (popup and save prompt); uncheck it to keep idle auto-lock
- Signed out / no vault yet: the same login-field overlay says **You're not signed in** (**Sign in**) or **Finish vault setup** instead of staying silent
- Footer, Security, and the full-vault top bar show the installed extension version (`v0.1.1` from the manifest)

## 2026-09-12 — Autofill picker as a suggestion menu

- Credential picker is a compact autocomplete-style list (no “Choose login” title, no Fill button — the row fills on click)
- Username is the primary line, with favicon (page icon, then Google; Google’s default globe is replaced by the VaultHarbor lock). Site hostnames are omitted (custom names like “Work” still show). Highlighted row shows a chevron. Menu is as wide as the visible login field (pill / underline wrapper, not a narrower inner input) and sits flush under it
- Picker and fill icon stay aligned to the field on transformed/filtered dialogs (Instagram, OpenAI, Workday); they no longer drift left, right, or to the page center
- Fill icon sits just left of the site’s show-password control, using the visible field wrapper (not a narrower inner input)
- Picker footer has a compact **Manage vault** control (next to close) that opens the full vault tab
- Overlay attachment: prefer the sign-in **dialog** over a clipping `overflow:hidden` form; walk shadow hosts; ignore `will-change` on `body`/`html`; keep the menu glued to the input on scroll/visualViewport; do not drop the fill icon for shadow-tree fields (`isConnected`)
- Picker width and bottom edge use the **visible field** (pill / underline wrapper), not a narrower inner input — sits flush under ChatGPT/Instagram pills and Infosys-style underlines without overlapping or leaving a hole. A field-width menu is not shifted sideways to fit a tight visual viewport
- Light or dark theme follows the host page; ↑/↓ + Enter to fill without stealing focus from the field

## 2026-09-07 — Autofill Fill on modal logins (Workday)

- Credential picker is now a `chrome-extension://` iframe inside the login dialog/form (Bitwarden/NordPass approach), so Fill does not dismiss Workday Sign In
- Fill simulates click, focus, and keyboard events, then sets value with `composed: true` input/change (React / Shadow DOM)
- Detect fields inside custom-element shadow roots; overlay icon is parented in the same dialog as the field
- Autofill remembers the focused field if a full-page scan misses the modal
- Detect Workday `data-automation-id` email/password fields; treat sized inputs as visible even when `offsetParent` is null

## 2026-09-07 — Extension autofill ignores branch/filter comboboxes

- Exclude GitHub-style branch/tag filter inputs (`role=combobox`, menu/listbox filters, “Find or create a branch…” placeholders)
- Tighten username selectors (no broad `id*="user"` / `name*="user"`) so page UI filters are not treated as login fields
- Username-near-password no longer falls back to an unrelated field elsewhere on the document

## 2026-09-02 — Extension autofill search-bar false positive

- Login field detection no longer treats generic page search inputs (e.g. LinkedIn top search) as username fields when no password field is present
- Multi-step logins (email-only first screen) still work via explicit username/email selectors
- When a page has multiple login forms (registration + sign-in modal), autofill targets the modal, focused field, or sign-in context instead of the first form in DOM order
- Added `extension/tests/detector.test.ts` for field-detection regressions

## 2026-08-31 — VaultHarbor rebrand follow-up (domain, repo, internals)

- Production site/API: `https://vaultharbor.manojhankare.in` (was `vaultsync.manojhankare.in`)
- GitHub repo links: `Manojhankare/VaultHarbor`
- Extension package: `vaultharbor-extension`; release zip: `vaultharbor-extension-<version>-chrome.zip`
- Extension internals: IndexedDB `vaultharbor`, alarm names, DOM ids, `MESSAGE_SOURCE` — with one-time migration from legacy `vaultsync` IndexedDB
- Firefox add-on id: `vaultharbor@manojhankare.in` (requires fresh install for existing Firefox users)
- Local/docker DB defaults: `vaultharbor` / `vaultharbor_test`; production Supabase `DATABASE_URL` unchanged until DB migrated
- Manifests include both old and new API hostnames during transition

## 2026-08-31 — Configurable auto-lock

- Security settings: idle auto-lock timeout (5 / 15 / 30 / 60 / 120 min; default 120)
- Session control: disable auto-lock until browser close (Security page or unlock checkbox)
- Idle-based locking replaces fixed 15-minute timer; autofill and vault use reset the idle clock
- Full vault and popup detect background auto-lock (15s poll, runtime broadcast, `VAULT_LOCKED` responses)
- Auto-lock pauses during recovery key, conflict resolve, and import wizard flows
- Missing activity timestamp initializes idle clock instead of skipping auto-lock indefinitely

## 2026-08-31 — Vault table layout

- Full-screen vault list redesigned as a table: tabs with counts, filter chips, sort
- Columns: checkbox, name (icon + URL), username/details, category badge, updated, row menu
- Floating selection bar matches mockup: Share, Move (coming soon), Delete

## 2026-08-31 — Sync conflict resolution fix

- Resolving a conflict now clears stale pending uploads that were re-triggering the warning
- When vault contents match (0 differences), **Continue** clears the conflict without forcing a choice
- `keep_local` restores the device copy from the conflict snapshot (not the auto-merged copy)
- Background sync skips while a conflict is unresolved; failed uploads keep pending for retry
- Conflict resolve dialog shows a loading overlay while applying your choice

## 2026-08-31 — Vault list multi-select

- Vault list column label corrected: **Updated** (was “Last used”; shows last modified time, not autofill usage)
- Item detail sidebar redesigned: field cards, metadata, action grid, close (×) button
- Floating bulk bar: export, delete, restore (trash), clear selection
- Bulk delete/restore shows progress in the selection bar; single-item delete/restore shows button loading state

## 2026-08-31 — Sync conflict details

- Resolve conflict modal lists item-level differences: only on this device, only on server, updated, deleted
- Filter chips and revision summary (local vs server) before choosing which copy to keep

## 2026-08-31 — Import items table UI

- Summary step uses a table layout: type tabs, status filters (New / In vault / In file / Invalid), password show/hide

## 2026-08-31 — Import auto-sync with failure details

- After import commit, vault uploads automatically (`syncAfterImport`)
- Import report shows sync success or a specific failure reason; **Sync now** retries from the report screen

## 2026-08-31 — Review & fix invalid import rows

- After summary, invalid rows open a fix step: edit fields (or change type) and **Save & include**, or **Skip**
- Fixed rows are re-checked for vault/file duplicates before continuing

## 2026-08-31 — Import compare & invalid details

- File duplicates: side-by-side choose **Keep row A** vs **Keep row B** (only one imported)
- Reveal passwords (and vault password on demand) while reviewing duplicates
- Summary lists invalid rows with row number and reason (e.g. missing username/password)

## 2026-08-31 — Import duplicate review UX

- Duplicate review shows source badges: **In your vault** vs **In this file**, with breakdown on summary step
- Skip / Import as new buttons have clear selected styling; review step shows progress and instructions

## 2026-08-30 — Import/export audit fixes

- Fix import report duplicate-skipped count; show unsupported-row and invalid counts separately
- Cancel background import session when the wizard closes or unmounts (Escape / ×)
- Duplicate review panel shows Existing vs Incoming side-by-side for vault duplicates
- Export: require folder selection when scope is Folder; block empty-scope exports; lighter folder list load
- VaultHarbor JSON import skips items with `deleted_at`; Bitwarden accepts `secure note` type rows
- Post-import sync reminder when vault has pending changes
- Import wizard detects vault auto-lock mid-flow and shows inline unlock (keeps review choices)
- Bump `papaparse` to ^5.7.0

## 2026-08-30 — Vault import & export

### Added

- Full-screen vault **Security → Import & Export**: import from Chrome/Google, Bitwarden, LastPass, NordPass, 1Password, Firefox, generic CSV, and VaultHarbor JSON/CSV
- Export to VaultHarbor CSV or JSON (local plaintext download)
- Background import session (atomic commit) and chunked export for large vaults
- Duplicate detection with skip / import-as-new / review (no overwrite)

See [docs/extension/IMPORT_EXPORT.md](extension/IMPORT_EXPORT.md).

## 2026-08-30 — Master password full-screen auth flows

### Changed

- Popup **Forgot master password?** opens `vault.html#recover-master` (full-screen recovery with recovery key + new master password)
- **Create master password** (post-signup) and **recover / update master** use the premium auth layout: strength meter, requirement pills, icon inputs, and tips
- Popup defers vault setup to the full-screen tab (`vault.html#setup-master`); reset-vault destructive flow uses the same auth styling on full-screen

## 2026-08-30 — Premium auth form UX

### Changed

- **Create account** and **forgot / reset password** use a shared premium auth layout: gradient title, icon inputs with show/hide, segmented strength meter, requirement pills, lock CTA, and tips accordion (full-screen tab)

## 2026-08-30 — Full-screen server connection picker

### Added

- Full-screen login (`vault.html`): **Server connection** bar on the login card; gear opens a side **Connection** panel (VaultHarbor Cloud vs self-hosted/custom URL) matching the popup Advanced flow

### Changed

- Popup login: **Server connection** bar replaces inline Advanced editor; shows **Using VaultHarbor Cloud** or **Using self-hosted server**; gear opens `vault.html#connection`
- Popup **Create account** opens `vault.html#register` (full-screen signup with password requirements)
- Custom server **Save** requires a successful connection test first (full-screen and popup flows)

## 2026-08-30 — Compact reset form

### Changed

- Account reset screen: compact header, two-column fields, password rules only after you start typing

## 2026-08-30 — Resend reset code

### Added

- **Resend code** on the account-password reset form (same `forgot-password` API, 60s cooldown)

## 2026-08-30 — Reset-password form scroll

### Fixed

- Full-screen forgot/reset flow can scroll so **Reset password** is reachable
- Password-rule checklist is compact chips instead of a tall stacked list

## 2026-08-30 — Forgot password opens full-screen vault

### Changed

- Popup **Forgot password?** opens `vault.html#forgot` in a browser tab (reuses an existing vault tab when present) so the reset-code flow is not cramped in the 360px popup

## 2026-08-30 — Full-screen vault manager

### Added

- Extension full-screen vault page (`vault.html`) for searching, filtering, creating, editing, and trashing vault items
- Secure note create/edit in the vault manager (encrypted with the existing vault blob)
- Trash view with restore (existing 90-day tombstones)
- Sync status and conflict resolution UI using the existing sync/ETag pipeline
- Popup **Open Vault** control to launch the full-screen page

### Changed

- Shared auth routing (`AuthRoot`) between popup and vault page
- Fill-from-extension can target another open tab that already matches the credential origin (matching rules unchanged)

## 2026-08-30 — Vault list scrollbar

### Fixed

- Broken CSS `rgba(14, 201, 252), …)` values (from an earlier color remap) that disabled custom scrollbar styling

### Changed

- Vault list and picker scrollbars: dark track, cyan thumb, no arrow buttons; list body max-height raised for longer vaults

## 2026-08-30 — Sharper marketing logos

### Changed

- Icon generator emits `icon256` / `icon512` and copies brand PNGs to `backend/app/pages/static/brand/`
- Marketing site loads logos from `/pages-static/brand/` (not GitHub raw); large placements use `icon512` for Retina sharpness
- Lockup `logo.png` export increased to 640px wide for OG/Twitter
- Extension popup/save-prompt/autofill pill use `icon128`/`icon512` (not 32px `logo-icon`) with slightly larger brand marks

## 2026-08-30 — Larger toolbar icons

### Changed

- Manifest / toolbar icons use ~2% padding so the VaultHarbor mark fills the browser toolbar and extensions menu
- Marketing site brand logos enlarged (nav, footer, hero float, about, install mockups, support)
- Site glow/border accents remapped from sky-blue leftovers to Harbor cyan/purple; GitHub release title and recovery-key download filename use VaultHarbor

## 2026-08-30 — VaultHarbor rebrand

### Changed

- Product name is **VaultHarbor** in the extension (manifests, popup wordmark, autofill pill/dropdown, recovery/reset copy) and on the marketing site (SEO, FAQ, legal pages, emails)
- Brand assets generated from `branding/vaultharborlogo_icon.png` and `branding/vaultharborlogo.png`; colors sampled from the lockup (`#000814`, `#0ec9fc`, `#0090f8`, `#8b5af2`)
- Tagline unchanged: **SECURE. SYNC. EVERYWHERE.**
- Domain, GitHub repo URLs, and internal `vaultsync-*` IDs unchanged (follow-up)

## 2026-08-30 — Extension runtime backend URL

### Added

- Extension login screen **Advanced** panel: configure a custom self-hosted backend URL (defaults to production), test connection via `GET /health`, reset to build default
- Runtime API base URL resolver (`chrome.storage.local`) with safe server-switch cleanup (logout, wipe local vault, clear device registration)

### Changed

- Extension API client resolves backend URL at request time instead of build-time constant only; `VITE_API_BASE_URL` remains the shipped default and for dev/fork builds
- Content script backend-origin guard reads storage fresh on URL change (no stale cache); autofill pause/resume avoids duplicate listeners when switching servers
- Sequential mutex for concurrent server URL switches

## 2026-08-29 — Landing page hero redesign

### Changed

- Landing hero (`GET /`): two-column layout with privacy badge, gradient headline, extension UI mockup (demo data only), browser availability row, trust feature strip, and ABOUT scroll indicator; responsive stack on mobile
- Site header nav: split VaultSync wordmark (white + blue gradient), white nav links, pill Install CTA, frosted-glass backdrop
- Hero visual: shield + multi-plane orbital rings (equatorial, polar, inclined) in a plus/star lattice around the mockup; hover lifts card and speeds rotation
- Hero availability row uses vendored official browser SVGs (Chrome, Edge, Brave, Chrome Web Store) from Wikimedia Commons, served at `/pages-static/browser-icons/`
- About section (`/#about`): two-column layout with gradient-accent headline, divider, body copy (including self-hosted backend), branded logo card, and subtle entrance/glow animations
- Public page copy: replaced em dashes with clearer punctuation and phrasing
- Install section (`/#install`): two-column glass panel with GitHub download CTA, numbered steps, store cards, and browser scene with VaultSync branding plus extension unlock popup
- Features section (`/#features`): hub layout with hex logo, six radiating feature items, gradient headline, and privacy footer banner

## 2026-08-29 — Open source license and contributing

### Added

- [LICENSE](../LICENSE) (MIT) and [CONTRIBUTING.md](../CONTRIBUTING.md) at repo root — issues, PRs, self-hosting, and attribution guidance
- [`.github/FUNDING.yml`](../.github/FUNDING.yml) — GitHub Sponsors badge and repo Sponsor button
- README/CONTRIBUTING support sections; landing page **Support** section (`/#support`) for store listing & hosting donations

### Changed

- Removed Buy Me a Coffee (limited in India); GitHub Sponsors + UPI via email for Indian supporters
- Landing footer: product-first links; subtle “Built by Manoj Hankare” credit (portfolio de-emphasized)
- Sponsor: split hero support section with logo, GitHub CTA, and four benefit columns (`/#support`)
- README license/contributing sections; `license` in `backend/pyproject.toml` and `extension/package.json`

## 2026-08-29 — Extension landing page

### Added

- Root route `GET /` on the backend — full marketing site with logo, feature icons, about/security/how-it-works sections, extension install steps, FAQ preview, Chrome/Edge store placeholders, SEO meta tags, and `GET /manifest.webmanifest`
- Legal/info pages: `GET /faq`, `GET /privacy`, `GET /terms` with shared nav and footer
- Site footer links to GitHub LICENSE and CONTRIBUTING.md

## 2026-08-29 — Vault popup UI (NordPass-style list)

### Changed

- Unlocked vault **list view**: sticky header (search + lock/logout icons), scrollable credential rows with favicons, inline open-site and overflow menu (copy/fill/edit/delete), sticky bottom toolbar (sync + add)
- Compact author credit under vault toolbar; global footer hidden on list view only (detail/add unchanged)
- `CredentialSummary` includes `uri` for open-site and favicons without opening detail
- Inline SVG icons (no new npm deps); thin branded scrollbar on vault list

## 2026-08-29 — Extension branding (transparent icons)

### Fixed

- Icon generator preserves **transparent PNG** alpha (no opaque `#050810` box on toolbar icons); lanczos3 resize, trim, safe padding for 16px
- `logo-icon.png` and manifest icons generated from `branding/vaultsynclogo_icon.png` only; full lockup stays in `logo.png`
- Edge store assets: `extension/public/store/icon128.png`, `promo-440x280.png`
- [branding/README.md](../branding/README.md) — two-layer asset rules (transparent icons vs CSS/page backgrounds)

## 2026-08-29 — Extension release workflow

### Added

- `extension/scripts/bump-version.mjs` and `package-release.mjs`; npm scripts `version:bump`, `package:chrome`, `release:chrome`
- GitHub Actions: push tag `extension-vX.Y.Z` → build, test, zip, GitHub Release
- [docs/extension/RELEASE.md](extension/RELEASE.md) — Chrome Web Store auto-update vs unpacked dev install

## 2026-08-29 — Save vs update on login capture

### Added

- NordPass-style login capture: same username + changed password → **Update password?** (updates existing entry); new username → **Save login?**

## 2026-08-29 — Focus dropdown for autofill

### Added

- Focusing or clicking username/password opens a VaultSync **dropdown** under the field with all matching logins (single or multiple); row or Fill autofills

## 2026-08-29 — Unlock-first save prompt + keep unlocked

### Changed

- Save-password iframe shows **Unlock to save** when the vault is locked, then the save form after unlock
- **Keep unlocked** checkbox on unlock (popup + save prompt): skips 15-minute auto-lock until browser closes, manual Lock, or Logout

## 2026-08-29 — Extension save-login (SPA sites)

### Fixed

- Save-password prompt on SPAs (e.g. LinkedIn): detect **Sign in** / **Log in** button clicks (not only form submit), password field removal after login, and `history.pushState` navigation
- Save prompt still offered when vault is locked (duplicate check skipped; unlock required to persist)
- `webNavigation` permission for post-login prompt on client-side redirects

## 2026-08-29 — Account password reset and master password recovery

### Added

- **Account password reset:** `POST /api/v1/auth/forgot-password` (202, anti-enumeration) and `POST /api/v1/auth/reset-password` (204); pluggable email via `app/email/` (Brevo default, Resend, SES stub, console for dev)
- **`password_reset_tokens`** table and Alembic migration `002_password_reset_and_recovery`
- **Master password recovery:** dual DEK wrap (master KEK + recovery KEK); recovery fields on `vaults` with preserve-on-omit on PUT
- **`DELETE /api/v1/vault`** — account password + `confirm: DELETE`; wipes vault and sync events
- Extension: recovery key interstitial, forgot-password flow (session-persisted), recover/reset vault pages, backfill banner for vaults without recovery key
- Extension tests: `recovery.test.ts`; backend tests: `test_password_reset.py`, `test_vault_recovery.py`

### Fixed (prerequisite — unlock/re-wrap was broken)

- `unwrapDek` / `importRawDek` now use `extractable: true` so re-wrap after unlock works
- `syncNow` re-reads revision after download (was uploading stale revision)
- `handleConflict` compares wrapped keys directly; surfaces `MASTER_PASSWORD_CHANGED` instead of wrong DEK unwrap
- Removed duplicate `CONTENT_LOGIN_SUBMITTED` handler in background messages

### Deployment

- Production: set `EMAIL_PROVIDER=brevo`, `EMAIL_API_KEY`, verified `EMAIL_FROM_*` on Vercel; run `flask db upgrade` for migration 002

## 2026-08-28 — Author attribution

### Added

- Author credit (Manoj Hankare / manojhankare.in) in READMEs, package metadata, API `/health`, OpenAPI contact, extension popup footer, and manifests

## 2026-08-28 — Extension branding

### Changed

- Popup UI uses dark theme and cyan→purple gradient from `branding/` assets
- Extension icons and in-popup logos generated from `branding/vaultsynclogo_icon.png` and `branding/vaultsynclogo.png` via `scripts/generate-icons.mjs` (runs automatically on `build:chrome`)

## 2026-08-28 — Extension API URL build fix

### Fixed

- Background and content-script IIFE builds now receive `VITE_API_BASE_URL` (previously `undefined/api/v1/...`, causing "Network request failed" on register/login)
- `.env` must live at `extension/.env` (not `extension/src/.env`) — Vite reads env from the extension project root

## 2026-08-28 — Production URL

### Changed

- Production API URL updated to `https://vaultsync.manojhankare.in` (extension manifests, env example, docs)

## 2026-08-28 — Browser extension v0.1

### Added

- MV3 extension in `extension/` (TypeScript, React, Vite)
- Chromium target: Chrome, Edge, Brave (`dist/chrome/`)
- Auth, device registration, encrypted vault, sync, autofill, save-login
- PBKDF2 → KEK → wrapped DEK → AES-GCM vault (per backend contract)
- IndexedDB local storage, `storage.session` for session DEK
- Offscreen document clipboard copy/clear
- Vitest suite (crypto, matching, vault, worker restart)
- Extension docs: README, BACKEND_INTEGRATION_NOTES, docs/{ARCHITECTURE,CRYPTOGRAPHY,AUTOFILL,SYNC}.md

### Notes

- Firefox build (`dist/firefox/`) produced but not verified in V1
- Client must send `wrapped_vault_key` on every vault PUT (backend footgun documented)

## 2026-08-28 — Backend v0.1 (initial)

### Added

- Flask backend with zero-knowledge vault storage
- Auth: register, login, refresh, logout, me (JWT + opaque refresh tokens)
- Devices, vault (ETag, optimistic locking), sync APIs
- PostgreSQL schema on Supabase (`vaultsync`)
- Alembic migration `001_initial`
- pytest suite (27 tests)
- Vercel deployment at `vault-sync-tawny.vercel.app`
- Project docs under `docs/` and `backend/docs/`

### Deployment fixes

- `pyproject.toml` entrypoint: `wsgi:app`
- Dependencies declared in `pyproject.toml` for Vercel builds

### Planned next

- Chromium browser extension (MV3)
