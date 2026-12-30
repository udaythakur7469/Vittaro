# Vittaro

An offline personal spending ledger for Android. It records your spending, shows where the money goes, warns you about budgets and bills, and keeps everything on your phone, locked behind a PIN or password. It is **not** a payment app: it never moves money.

- Free software, GPL-3.0-or-later (`LICENSE`). No ads, no trackers, no account, no server.
- Android only for now. Distributed as a signed APK on GitHub Releases (no Play Store).
- Reads bank SMS (optional) and turns them into entries you review and confirm. Messages never leave the phone.
- Details: `PRIVACY.md` (what is stored and sent), `SPEC.md` (how it works), `CHANGELOG.md`, `NOTICE.md` (third-party licences).

## For people who want to use it

Download the APK from the Releases page and follow the install steps in `GUIDE.md` section 8.

## For people who want to build it

`GUIDE.md` explains every step from nothing installed to a signed APK built by GitHub, assuming you know nothing. In short:

```
npm ci
npm test              # 100+ automated tests (the Java reader is checked too if a JDK is installed)
npm run test:browser  # runs the app in real Chrome with the real security policy
npm run serve         # http://localhost:5173/  (add ?mode=demo for the sample-data demo)
```

Pushing to `main` runs the tests and builds a signed APK as a workflow artifact. Pushing a tag such as `v1.0.0` publishes a GitHub Release.

## How it is built

The interface is plain HTML, CSS and JavaScript (`src/`), run inside a Capacitor Android shell (`android/`) with a small Java layer for what a web page cannot do: fingerprint unlock, screenshot blocking, reading SMS, reminders, the widget, folders for automatic backups. See `SPEC.md`.
