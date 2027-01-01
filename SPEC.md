# Vittaro: how it works

This document describes the app as built (version 0.8.0). Where something is promised but not done, it says so. The approved HTML demo (`reference/demo-final.html`) is the contract for how the app looks and behaves; a test (`tests/parity.test.mjs`) checks that the app's demo mode draws every screen and sheet identically to it.

## 1. Product
- A personal ledger: expenses, income, refunds, transfers, lent and borrowed money, budgets, goals, bills and recurring entries, credit cards (limit, bill date, due date), exchange rates for other currencies, analytics computed on the phone (safe to spend per day, projection, heatmap calendar, needs vs wants, leaks, year over year, month-end report card).
- Not a payment app. Android first. iOS later would use manual entry and statement import (SMS reading is Android-only).
- Name: Vittaro. Package ID: `io.github.udaythakur7469.vittaro` (changeable only until a public 1.0.0). Licence: GPL-3.0-or-later.

## 2. Architecture
- Option A: the demo's own HTML/CSS/JS (`src/`, concatenated in file order into `www/app.js` by `scripts/build.mjs`) inside a Capacitor 9 Android shell (compileSdk 36, minSdk 24). Global state `S`, string-template rendering, event delegation through `data-a` attributes.
- Two modes in one bundle: `?mode=demo` (frozen sample data, PIN 1234; used by the parity test) and the real app (empty start, real date, encrypted storage). Real-app behaviour is installed by `installApp()` so the demo stays identical.
- The native layer is Java, not Kotlin (a deliberate choice). Plugin `VittaroNative`: screenshot block, biometric prompt, save file, SMS receiver and queue, reminders, widget, folder access for backups, alert sheet, app fingerprints.
- Offline first. Only two internet requests (section 6).

## 3. Security
- Data is one encrypted blob (AES-256-GCM) in IndexedDB, written 250 ms after changes. A random 32-byte data key encrypts it; that key is stored only wrapped.
- Passwords and PINs are stretched with Argon2id (hash-wasm, 64 MB, 3 passes, 1 lane), bundled offline. Vaults made before 0.5.0 used PBKDF2-SHA-256 (600,000 rounds) and upgrade when the PIN is typed. Measured in desktop Chrome: about 0.5 s to unlock.
- Strong mode: the data key is wrapped twice, by the PIN/password key and by a 24-character recovery key. Easy mode: wrapped by a non-extractable device key, with the PIN checked against a separate verifier. Switching modes keeps the data key.
- Wrong-attempt ladder: 5 tries, then waits of 30 s, 1 min, 5 min, 15 min, 1 h. Optional erase after N wrong tries (off by default). Auto-lock. Screenshots and the recents preview are blocked (switchable). Lock is asked again for sensitive actions.
- Biometric quick unlock: an Android Keystore key, invalidated when fingerprints change.
- A Content-Security-Policy in `index.html` allows only the app's own files, WebAssembly for Argon2id, and the three web addresses in section 6.
- Not encrypted by the PIN, by design: waiting bank messages and the alert sheet (section 5), both in Keystore-protected app storage. See `PRIVACY.md`.
- Spec change: the original plan said Argon2id from the start; PBKDF2 was used for sittings 1 to 4.
- Not yet done: the recovery-key confirmation is a tick box as in the demo (the plan said re-entering part of the key).

## 4. Bank messages
- A rule-based reader (`src/js/12-sms.js`): recognises about 18 Indian banks by sender, ignores OTPs, failures, notices, mandates, dues and promotions, and extracts direction, amount, merchant, last digits, date, time and reference. Formats come from public examples and are not yet checked against real phones.
- Each message becomes a staged entry the person reviews: duplicate detection, transfer-pair detection, refund and "received from someone you lent to" guesses, merchant-to-category learning.
- Unknown banks or formats: the person taps the amount, the merchant and the direction word in one message ("Teach Vittaro"); Vittaro stores the words before each as a small rule (`src/js/54-teach.js`) and reads later messages from that sender. Rules are in the encrypted data and in backups.
- The raw text is deleted after the entry is confirmed or dismissed.

## 5. Notifications
- Scheduled with Android alarms (inexact, may be a few minutes late): daily nudge, bills and card dues, weekly and monthly summaries, backup reminder, lent-and-borrowed, goal dates, budget pace. Generic text unless "Show amounts on lock screen" is on. Quiet hours.
- Alerts in the app (budget 80% and 100%, unusual spending, goal milestones, update available, messages to review) are also shown as phone notifications when the app is open in the background.
- While the app is closed: when a bank message arrives, the Java copy of the reader checks it against the alert sheet (`AlertEngine`, `AlertLogic`, `SmsParser`) and can raise overall and per-category budget alerts and unusual-spending alerts. The alert sheet (budget numbers, merchant rules, typical amounts, taught formats) is encrypted with a Keystore key that does not need the PIN and is deleted when the switch is turned off. Goal milestones are not raised while closed (they only happen inside the app).

## 6. Internet
Exactly two requests, at most once a day after unlock: exchange rates (jsDelivr, with a second address as fallback) and the latest release number (GitHub API). Neither carries user data.

## 7. Backup and export
- Encrypted backup file: Strong mode backups carry the wrapped keys (the old PIN or recovery key opens them); Easy mode backups use a separate backup password (Argon2id). Restore saves a safety copy first.
- Automatic backup to a folder chosen with the system picker, daily or weekly, only the newest two backups kept (manual ones go to the same folder), made on the next unlock after it falls due (Android cannot reliably run the app at a fixed time while closed), and before the first run of a new version.
- CSV (with spreadsheet-formula protection) and PDF summaries.

## 8. Widget
"Safe to spend today": hidden dots unless the person turns amounts on; reset to dots when the app locks, unless amounts are switched on. Buttons "+ Expense" and "+ Income" open the app on the Add screen after unlock; nothing is added from the widget.

## 9. Build and release
GitHub Actions (`.github/workflows/build.yml`): tests, then a signed release APK on every push to `main` (workflow artifact); a public GitHub Release only for tags beginning with `v`. Signing key and passwords live only in GitHub Secrets. No beta releases: only the finished app is published. Android never installs silently, so updates are tapped by the person.

## 10. Testing
Automated: unit and screen tests in jsdom, a parity test against the approved demo, Java-versus-JavaScript reader checks on a Java runtime, and a real-Chrome smoke test with the production security policy and Argon2id settings. Not automated and not yet done: the Android compile and everything on a real phone (see `GUIDE.md` section 9).

## 11. Open items
Real-phone testing and fixes; real bank message samples; name and trademark checks for "Vittaro"; iOS; split with friends and custom dashboards (deferred); other languages (the app is English only but built to add more).
