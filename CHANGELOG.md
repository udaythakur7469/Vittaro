# Changelog

Vittaro has not had a public release yet. These are the build sittings so far; the first public release will be 1.0.0, after real-phone testing.

## 0.9.4
- No flash of the last page with instant auto-lock, and one matching screen at launch.
- Screen recording follows your "Hide app in recent apps" switch, including the lock screen.
- Anything you were typing is still there after leaving the app.
- Add your own currency. Budgets change only when you press Save.
- Daily update check around 5 am with a notification, and smoother update screens.
- Bank notifications only for messages where money really moved.
- The repeating tip is removed. Every day without spending is outlined.

## 0.9.3
- Arrows on the spending calendar to see earlier and later months.
- Forecast and daily spending graphs line up. Fixed the small square for a spent day in the two-week grid.
- Max savings: see saved and expected savings, beat your past months, and what each spend changes. Turn it on under Goals.

## 0.9.2
- Delete a family member, friend, merchant or other contact. Past entries keep the name.

## 0.9.1
- In-app updates: see what changed, download and install from About.
- Mark a bank message as "not a payment" so it is not flagged again.
- Fixed: the widget hid amounts even with "Show amounts" on.
- The budget period is shown by its dates. License opens on GitHub.
- Budgets: the −/+ control shows the exact amount instead of a rounded one.

## 0.9.0
- Type any budget amount. New category button on Budgets.
- Adding a contact opens its own form.

## 0.8.9
- Greeting stays on one line; hide amounts and notifications share one menu button.
- Home tiles are tappable and open where their data is added or shown.
- Your own contacts (family, friends, merchants, other) with search and sorting. Sample names removed.
- Bank-message notifications clear everywhere once dealt with.

## 0.8.8
- Fixed the broken layout of Insights → Reports.

## 0.8.7
- Test notification button removed.
- Read notifications are removed, with slide-in and slide-out animations.
- Personal care uses the app's gold.

## 0.8.6
- Backups go to one folder and only the newest two are kept.
- A week is Monday to Sunday in the weekly summary, its PDF and the streak grid.

## 0.8.5
- New users see every card and section, each with its own empty state.
- Activity filters moved to a drawer, with category and sub-category.
- Sub-categories have their own list; add categories and sub-categories while adding an entry.
- "Other" is soft gold. Removed a saved sample notification. Calendar no longer marks days before your first entry.

## 0.8.4
- Back button closes drawers and returns to the previous page. The app opens on Home after unlock.
- Fingerprint prompt opens by itself. One switch for fingerprint or face unlock.
- App icon shortcuts added. Keyboard no longer overlaps the number pad.
- Home, Insights and More no longer show sample or empty statistics. "Good night" greeting.
- Fixed: scrolled content under the status bar; setup screen flicker.

## 0.8.3
- Fixed: no amount could be saved in the Android app; the category could not be chosen on the Add screen.
- Android now asks for notification permission for reminders.
## 0.8.0 (fixes before phone testing)
- Bills, card payments and settlements use your own accounts; recurring entries are added when due.
- Edit and delete for entries, accounts, goals, bills and people; change PIN; receipt photos; rules import and export.
- Demo-only text and controls replaced.
## 0.8.0 (Sitting 8)
- Release preparation: LICENSE, README, SPEC (rewritten for the real build), PRIVACY, NOTICE, CHANGELOG.
- A Content-Security-Policy that allows only the app's own files and the three web addresses it uses.
- Signing key made with OpenSSL (`vittaro.p12`); Java is no longer needed on your computer.
- A real-Chrome smoke test (`npm run test:browser`), also run by GitHub. Measured: Argon2id unlock about 0.5 s in desktop Chrome.
## 0.7.0 (Sitting 7)
- Widget buttons "+ Expense" and "+ Income" open the app (after unlock) on the Add screen.
## 0.6.0 (Sitting 6)
- Budget (overall and per category) and unusual-spending alerts while the app is closed, using a small Keystore-protected alert sheet. Off switch in Notifications.
- Java copy of the bank-message reader, checked against the JavaScript one.
## 0.5.0 (Sitting 5)
- Argon2id replaces PBKDF2 (old vaults upgrade when the PIN is typed).
- Teach Vittaro a bank format from one message, including banks it did not know.
- Bank messages waiting for review survive a restart.
## 0.4.0 (Sitting 4)
- Reminders for lent and borrowed money, goal dates and budget pace; in-app alerts also shown as phone notifications when the app is in the background.
## 0.3.0 (Sitting 3)
- Switch Strong and Easy protection, exchange rates and update check, PDF summaries, reminders, home-screen widget, automatic backup to a folder.
## 0.2.0 (Sitting 2)
- Bank message reader and review flow, encrypted backup and restore, CSV export, fingerprint unlock, screenshot block.
## 0.1.0 (Sitting 1)
- The approved demo's interface in an Android shell, real encrypted lock and setup, empty states, signed APK build on GitHub.
