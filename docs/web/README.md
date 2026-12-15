# Web vault prototype

A browser vault in [`web/`](../../web/). People sign in, unlock with the master password, and view or edit logins. The extension is still required for autofill.

The API and the extension are unchanged. Crypto in `web/src/crypto/` is a copy of the extension contract: PBKDF2-SHA256 over the KDF salt string as UTF-8, AES-256-GCM, and a recovery wrap on first-time vault creation. See [client crypto](../../backend/docs/CLIENT_CRYPTO.md).

## Run locally

The dev server is fixed to **http://localhost:3000**. The local API already allows that origin. `http://127.0.0.1:3000` is a different origin and the API will refuse it.

```powershell
cd web
npm install
npm run dev
```

Default API URL is `http://localhost:5000`. Override it with `VITE_API_BASE_URL` in `web/.env` (see [`.env.example`](../../web/.env.example)). Start the API separately from `backend/`.

## What this prototype does

- Register and sign in with the account password. Register does not return tokens, so the site signs in immediately after.
- Unlock an existing vault, or create an empty one when the API returns `VAULT_NOT_FOUND`.
- Show the recovery key once and wait until it is confirmed.
- Search, show, copy, add, edit, and soft-delete logins.
- Show Trash and restore a deleted item. Deleted rows stay for 90 days.
- Show whether a recovery key is set, and rotate it. The new key is shown once.
- Leave notes, cards, and other item types in the blob. They are listed by name and type only.

The interface is dark by default, with a light theme stored only in this browser. See [design notes](DESIGN.md). The layout change does not add a dashboard, generator, devices page, or import/export.

Account password and master password are separate forms. Tokens stay in `sessionStorage` for the current tab. The decrypted key stays in memory. Logout sends this tab's refresh token with `all_devices` false.

Saves resend the existing wrapped vault key and any recovery fields already on the vault. They do not send `device_id`. Deletes set `deleted_at`. Restore clears it. Rotating a recovery key replaces those recovery fields after the save succeeds.

The vault locks after 5 minutes without a key press, click, or input, and after the tab stays hidden for 60 seconds. That lock drops the decrypted screen before it talks to the API. Unsaved edits are discarded. After 15 minutes without a key press, click, or input, this tab signs out. The clock keeps running on the vault, the locking screen, the unlock screen, and vault setup, and it does not run on the one-time recovery-key screen. Sign-out revokes only this tab's refresh token. A shown password hides again after 30 seconds. Copying a password or a recovery key tries to overwrite the clipboard 30 seconds later. The recovery key text is hidden while that tab is in the background.

## Deploy

Host `web/` as its own Vercel project. Do not change the backend project root.

| Setting | Value |
|---------|--------|
| Root directory | `web` |
| Framework | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment | `VITE_API_BASE_URL=https://vaultharbor.manojhankare.in` |

[`web/vercel.json`](../../web/vercel.json) rewrites routes to `index.html` and sends a content-security policy, `X-Frame-Options: DENY`, `nosniff`, `no-referrer`, and HSTS. Those headers apply to the deployed site, not to `npm run dev`. Redeploy the web project after changing them. The policy allows the page to call `https://vaultharbor.manojhankare.in`.

Before the deployed site can call the API, append its origin to the **backend** project's `CORS_ALLOWED_ORIGINS`. Keep every origin already listed. Leave `CORS_ALLOWED_ORIGIN_REGEXES` unchanged. The extension does not use CORS. Replacing that variable is what would affect other clients.

Add `http://localhost:3000` to the same list only if the local site should call the production API.

## Not in this prototype

Autofill, import/export, master-password change, and signing in with the recovery key.
