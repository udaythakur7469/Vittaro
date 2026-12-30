# Third-party software in Vittaro

Vittaro itself is free software under the GNU General Public License, version 3 or later (see `LICENSE`).
It includes or is built with the following, each under its own licence:

| Part | What it is | Licence |
|---|---|---|
| hash-wasm (Argon2id) | Password stretching, copied into `src/vendor/argon2.js` and bundled into the app | MIT, `licenses/hash-wasm-MIT.txt` |
| Hanken Grotesk | Text font, bundled in the app | SIL Open Font License 1.1, `licenses/Hanken-Grotesk-OFL.txt` |
| Bricolage Grotesque | Heading font, bundled in the app | SIL Open Font License 1.1, `licenses/Bricolage-Grotesque-OFL.txt` |
| Capacitor (core, Android) | Runs the web app inside an Android app | MIT |
| AndroidX (biometric, documentfile, core) | Fingerprint prompt, folder access, notifications | Apache License 2.0 |
| jsdom, puppeteer-core | Used only to test the app, never shipped | MIT, Apache-2.0 |

All of these licences allow use inside a GPL-3.0-or-later program. This list was written by hand; if you add a dependency, add it here.
