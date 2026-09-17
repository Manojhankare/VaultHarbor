# Extension project structure

See [extension/docs/PROJECT_STRUCTURE.md](../../extension/docs/PROJECT_STRUCTURE.md) for the full layout.

```text
extension/
├── src/
│   ├── background/     service worker, messages, clipboard, session key, restart-safe import sessions
│   ├── content/        form detection, autofill, overlay isolation, save-login UI
│   ├── popup/          React UI (toolbar popup, picker, save-prompt)
│   ├── vault/          crypto, codec, atomic storage/mutation coordination, auto-lock leases
│   ├── sync/           account-fenced upload/download, deletion and conflict handling
│   ├── auth/           tokens, login flow
│   ├── api/            REST client
│   ├── domain/         URL matching
│   ├── import/         CSV/JSON import adapters, duplicate detection
│   ├── export/         VaultHarbor CSV/JSON exporters + encrypted .vhbak backup
│   └── shared/         browser shim, constants, errors
├── tests/
├── dist/chrome/        Chromium build output
└── dist/firefox/       Firefox build output (unverified)
```
