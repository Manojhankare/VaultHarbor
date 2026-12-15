# Web project structure

Vite + React + TypeScript app in [`web/`](../../web/). It does not import the extension. Crypto and the vault JSON shape are copied so the extension build stays untouched.

```text
web/
├── index.html
├── package.json
├── vercel.json              ← SPA rewrite to index.html
├── vite.config.ts           ← dev server port 3000
├── .env.example
├── public/
│   └── vaultharborlogo_icon.png
└── src/
    ├── main.tsx
    ├── App.tsx              ← sign-in, unlock, setup, vault phases
    ├── styles.css           ← dark/light tokens and component classes
    ├── theme.ts             ← localStorage theme preference only
    ├── types.ts
    ├── session.ts           ← tab sessionStorage for tokens only
    ├── password.ts
    ├── api/
    │   ├── client.ts        ← fetch, refresh, error codes
    │   ├── auth.ts
    │   └── vault.ts
    ├── crypto/
    │   ├── base64.ts
    │   ├── vault-crypto.ts  ← PBKDF2 + AES-GCM framing
    │   └── recovery.ts
    ├── vault/
    │   ├── codec.ts         ← login edits, trash, restore, search
    │   └── open-vault.ts    ← unlock, create, save, recovery rotation, reload
    └── ui/
        ├── AuthScreen.tsx
        ├── UnlockScreen.tsx
        ├── SetupScreen.tsx
        ├── RecoveryScreen.tsx
        ├── VaultScreen.tsx
        ├── VaultShell.tsx   ← sidebar and toolbar
        ├── SiteLink.tsx     ← link to the marketing site
        ├── FocusedScreen.tsx
        ├── ThemeProvider.tsx
        ├── Button.tsx
        ├── TextField.tsx
        ├── Dialog.tsx
        └── Toast.tsx
```

## Save contract

`open-vault.ts` builds every `PUT /api/v1/vault` body:

- `wrapped_vault_key` is the key already on the vault. Edits re-encrypt with the same data key.
- Recovery fields are included only when the last response had all of them, and never as `null`.
- `device_id` is omitted.
- `client_mutation_id` is a new UUID per save.
- Login edits copy the existing item and change name, username, password, URL, and notes.
- Delete sets `deleted_at`. Restore clears it.
- Recovery rotation sends a new wrap and leaves the data key unchanged.

A new vault is created only after `GET /api/v1/vault` returns `VAULT_NOT_FOUND`.
