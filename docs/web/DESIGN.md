# Web visual system

The web vault uses a dark-first theme. Light mode is a second set of tokens, not an inversion. The choice is stored in `localStorage` under `vaultharbor.web.theme`. Account tokens stay in `sessionStorage` and are not cleared when the theme changes. The default is dark. The site does not follow the operating system theme.

Tokens live in [`web/src/styles.css`](../../web/src/styles.css). Inter is the variable font from `@fontsource-variable/inter`, bundled by Vite so the content-security policy can keep `style-src 'self'`. Icons are Lucide. The logo is [`web/public/vaultharborlogo_icon.png`](../../web/public/vaultharborlogo_icon.png), copied from branding and shown at its own aspect ratio.

## Contrast adjustments

Surface colors match the design spec. Two text and button pairs are adjusted so labels pass WCAG AA:

- Dark primary buttons use `#2B5FD0` with light text. White text on the spec blue `#568BFA` is about 3.3:1. `#568BFA` remains the accent for focus rings and the active navigation bar.
- Muted text is `#8E9DB3` in dark mode and `#5A6A80` in light mode. The spec muted colors fall short of 4.5:1 on the page background.
- Filled danger buttons use a darker red with white text. The spec danger color remains the border and icon color.

## What this app implements

Sign-in, account creation, vault setup, the one-time recovery key, unlock, and the login vault. The unlocked vault has a sidebar with Vault, Trash, and Security, plus a toolbar, list, and detail panel. Trash lists deleted items and can restore them. Security shows whether a recovery key is set and can rotate it onto the one-time recovery screen. On a wide screen the window stays fixed: the login list scrolls on its own, and the open login stays in view. Choosing a login opens a read-only view. Edit opens the form. Below 1200px the sidebar becomes an icon rail and the detail panel stacks under the list; choosing a login scrolls that editor into view. Below 768px the rail becomes a top bar, and Vault, Trash, and Security stay on that bar. Search stays in the list column.

Passwords stay hidden until Show, then hide after 30 seconds. Idle lock (5 minutes) and hidden-tab lock (60 seconds) still run immediately and do not wait for a dialog. Only the Lock button, and opening a different login with unsaved edits, ask first. Cancel still drops the draft without asking. Fifteen minutes without a key press, click, or input signs out this tab only. That clock stays running through lock and unlock, and it stays off on the recovery-key screen.

## Not in this UI

Dashboard, favorites, password generator, devices, import/export, encrypted backup, identities, recovery-key sign-in, and editors for notes or cards. Other item types stay read-only. There is no disabled navigation for those sections.
