# Vittaro: complete setup guide

This guide takes you from "I have a zip file" to "Vittaro is installed on my Android phone", and then shows how every later change you make gets built into a new APK automatically.

You do not need to know anything beforehand. Every step says what to click or type, and what you should see afterwards. If what you see is different, stop and use the Troubleshooting section at the end.

---

## 0. Read this first: what is finished and what is not

This is **Sitting 8** (version 0.8.0). Each sitting ends with something that runs.

**Finished, with 104 automated tests passing:**

- Everything from Sittings 1 and 2: the demo's interface (checked screen by screen against the approved demo), real encryption, lock screen, wrong-attempt waits, recovery key, empty states, bank message parsing and review, encrypted backup and restore, CSV export.
- **Switching Strong and Easy protection (new).** More > Accounts and settings > Security > Protection mode. It asks for your PIN or password, saves a safety backup first, then re-wraps the key. All entries are kept. Going to Easy asks for a backup password (8 or more characters). Going to Strong shows a new recovery key once. If the safety backup is not saved, nothing changes.
- **Exchange rates and update check (new).** Once a day after you unlock, Vittaro fetches rates and the latest release number. Nothing about you is sent. Offline is silent. A newer version appears in your notification list and on the About page; "Check for updates" checks right away. Rates come from a free public currency file served by jsDelivr, with a second address as a fallback. **I could not reach either address from my workspace, so the exact response format is unverified.** The parser is tested against the format that file is documented to use. If rates never update on your phone, tell me.
- **PDF summaries (new).** The weekly and monthly summary sheets now export a real PDF (text, built-in font, rupee amounts printed as "Rs"). It was checked by reading it back with a PDF tool here.
- **About page (changed).** The demo showed made-up fingerprints. The real app now reads the real APK and signing-certificate SHA-256 from the installed app, so you can compare them with the ones you note after each build.

- **More notifications (new in Sitting 4).** Three more are scheduled with Android, so they arrive even when Vittaro is closed:
  - *Lent & borrowed:* if someone still owes you, a reminder comes every two weeks after the date you lent. It stops once you record the money as received. Generic text ("Someone still owes you money") unless you switch on "Show amounts on lock screen".
  - *Goal dates:* 30 and 7 days before a goal's date, if it is not fully funded.
  - *Budget pace:* when your month is on track to end over budget, one reminder a few days ahead.
  - Alerts that depend on a new entry (budget at 80% or 100%, unusual spending, goal milestones, update available, bank message to review) are worked out inside the app, because your data is encrypted and Android cannot read it while Vittaro is locked or closed. If one happens while Vittaro is open but in the background, it is also shown as a phone notification with generic text. Sitting 6 adds budget and unusual-spending alerts while the app is closed; see below.

**Written in Sittings 3 and 4 but never compiled or run on a phone:**

- Reminders: daily nudge, bills due soon, weekly and monthly summary ready, backup reminder. The app works out what and when; Android fires them. Texts are generic (no bill names, no amounts) unless you switch on "Show amounts on lock screen". Quiet hours are respected. Android may deliver them a few minutes late; they are re-armed after the phone restarts.
- Home-screen widget: "Safe to spend today". Shows hidden dots until you switch on "Show amounts on widget". With the switch off it shows dots; with it on, the amount stays visible even while Vittaro is locked. Long-press the home screen, choose Widgets, find Vittaro.
- Automatic backup to a folder you choose (system folder picker). **Honest limit:** Android does not reliably run an app at 03:00 while it is closed, so the backup is made the next time you open and unlock Vittaro after it falls due (daily or weekly). Only the newest two backup files are kept. A backup is also made before the first run of a new version. Manual backups go to the same folder, and only the newest two backup files are kept there.
- The behaviour of all of this is tested with a stand-in for the Android plugin. The Java itself is not compiled or run by me. Expect the first GitHub build to possibly show a Gradle or Java error; send me the red text.

**New in Sitting 8: release preparation and a real-browser check**

- **Files for the repository (new):** `LICENSE` (GPL-3.0, the full text), `README.md`, `SPEC.md` (rewritten to describe the app as it is really built; the old Flutter plan is gone), `PRIVACY.md` (what is stored, what is sent, what Android can read without your PIN), `NOTICE.md` and `licenses/` (the fonts and the Argon2 library), and `CHANGELOG.md`. Commit them with the rest. Before publishing 1.0.0 read `PRIVACY.md` and `SPEC.md` once: they are written for the public, in your name.
- **A security policy for the app's page (new).** The app now tells the Android web view to run only its own files and to contact only three addresses (the two exchange-rate addresses and GitHub). This limits the damage if a bug ever let foreign text into a page. It is enforced: a test adds an inline script to the page and checks it is refused. **If, after installing, Vittaro shows a blank or white screen**, tell me: this policy is the first suspect, and the fix is to delete the line starting `<meta http-equiv="Content-Security-Policy"` in `src/index.html`.
- **A real-browser test (new).** `npm run test:browser` opens the built app in real Google Chrome, creates a vault with the production Argon2id settings, reloads, unlocks, and fails on any console error or security-policy violation. GitHub runs it too. Measured here in desktop Chrome: creating the vault about 1 s, unlocking with a PIN about 0.5 s. A phone will be slower, probably 1 to 3 seconds; checklist item 27 asks you to note it.
- What this does **not** prove: the Android build and everything that needs a phone, as before.

**New in Sitting 7: widget quick-add buttons**

- The home-screen widget now has two buttons, **+ Expense** and **+ Income**. They open Vittaro; if it is locked you unlock it first, and then it goes straight to the Add screen with that kind chosen. Nothing is added or shown by the widget itself, so the widget stays as private as before. The widget is a little taller now (long-press the home screen, remove the old widget and add it again if it keeps its old size). Not run on a phone: the behaviour is tested with a stand-in for Android.

**New in Sitting 6: alerts while Vittaro is closed**

- When a bank message arrives while Vittaro is closed or locked, Android now checks it and can notify you: **overall budget at 80% and 100%**, **category budget at 80% and 100%**, and **unusual spending** (a spend more than three times the usual for its category and over Rs 1,000, the same rule the app uses). Goal milestones are not included: they only happen when you add money to a goal, which you do inside the app.
- **How it works, and what it costs you in privacy.** Your data is locked behind your PIN, so Android cannot read it while the app is closed. So each time you unlock, Vittaro saves a small "alert sheet" in Android's protected storage (encrypted with an Android Keystore key that does not need your PIN): budget limits and how much is spent, your merchant-to-category rules, the typical amount per category, and any bank formats you taught. It does **not** hold a list of transactions, account numbers, notes or message text. Someone who has your unlocked phone with special tools (root access, or a forensic copy of an unlocked phone) could read those numbers without your PIN. An ordinary app or person cannot: the file is inside Vittaro's private storage and encrypted. Bank message texts waiting to be reviewed already sit in the same kind of storage. If you do not want this, switch off Notifications > Budget and unusual-spending alerts, and the sheet is deleted. It is also deleted when you erase everything or switch off bank message reading.
- It only works while bank message reading is on (Teach Vittaro > Read bank messages). The text of the alert is generic ("Budget alert, open Vittaro to see which budget") unless you switch on "Show amounts on lock screen". Quiet hours are respected: an alert that arrives during quiet hours is delivered when they end.
- **Limits.** A message from a merchant with no rule yet counts toward the overall budget only, not a category. The alert sheet is refreshed each time Vittaro is open, so alerts can be stale if you do not open it for weeks; once the budget month saved in the sheet is over, the alerts pause until you open the app. If the same event is later confirmed inside the app you may see the in-app banner for it again. The reader is a second copy of the SMS rules written in Java. A test runs the Java copy and the JavaScript copy on the same sample messages and checks the answers match; the Android parts around it are not compiled by me.

**New in Sitting 5:**

- **Argon2id encryption (new).** Your PIN or password is now stretched with Argon2id (64 MB of memory, 3 passes) instead of PBKDF2. It is bundled inside the app (the open-source hash-wasm library, MIT licence, copy in `src/vendor`), so nothing is downloaded. It is checked against the published reference test result. Old vaults still open, and are upgraded to Argon2id automatically **the next time you type your PIN or password** (quick unlock does not upgrade). The recovery-key lock is upgraded when you make a new recovery key; because that key is 24 random characters, it was already safe. New backups use Argon2id for the backup password; old backups still open. **Unverified on a real phone:** how long unlock takes. I expect about one to two seconds. If it feels too slow or the app runs out of memory on an older phone, tell me and I will lower the setting.
- **Teaching Vittaro a bank format (new).** If a message comes from a sender Vittaro does not know (and looks like a debit or credit), it is now staged as "Message not understood". Tap **Teach Vittaro**, tap the amount, the merchant's first word, and the word that shows money going out or in, and give the bank a name. Vittaro keeps the two words before each of them as a small rule and reads later messages from that sender. Messages from the same sender already waiting are read too. Rules live in the encrypted data, go into backups, and can be removed under More > Teach Vittaro > Formats you taught. The merchant is read up to words like "on", "via", "ref" or the first full stop, up to five words. Messages from unknown senders that look like debits are now shown for review; if a shop or app sends such a text, tap Dismiss.
- A fix found on the way: bank messages waiting for review kept their bank name only until you closed the app; now they survive a restart.

**Still not built:**

- Real bank messages from your phone have never been tested, so the closed-app alerts have only been tested on sample messages. Section 9 explains how to report one safely.
- Name and trademark checks for "Vittaro" (I can search public listings, but that is not legal clearance).

---

## 1. What you need

- A computer (Windows, Mac or Linux) with internet.
- An Android phone, Android 7.0 or newer.
- A free GitHub account: https://github.com (your username is `udaythakur7469`).
- About 1 hour the first time.

Words used below:

- **Terminal**: a window where you type commands. On Windows, open the Start menu, type `PowerShell` and press Enter. On Mac, press Command+Space, type `Terminal` and press Enter. On Linux, press Ctrl+Alt+T.
- **Repository (repo)**: a project folder stored on GitHub.
- **Commit and push**: save a version of your files and upload it to GitHub.

---

## 2. Install the tools on your computer

### 2.1 Node.js

1. Go to https://nodejs.org
2. Click the button labelled **LTS** and install it with all default options.
3. Close your terminal and open a new one.
4. Type `node --version` and press Enter. You should see `v22` or a higher number. If you see "not recognized" or "command not found", restart the computer and try again.

### 2.2 Git

1. Go to https://git-scm.com/downloads and install it with all default options.
2. Open a new terminal. Type `git --version`. You should see a version number.
3. Tell Git who you are. Type these two lines, replacing the values with yours:
   ```
   git config --global user.name "Your Name"
   git config --global user.email "your-github-email@example.com"
   ```

### 2.3 OpenSSL (to create your signing key; no Java needed)

OpenSSL is a small tool for making keys. You probably already have it:

- **Windows:** it comes with Git. After installing Git (2.2), open **Git Bash** from the Start menu (not PowerShell). In Git Bash, type `openssl version` and press Enter. You should see a version number.
- **Mac and Linux:** open a terminal and type `openssl version`. You should see a version number.

You do **not** need to install Java, Android Studio or the Android SDK. GitHub installs its own Java on its servers when it builds the app.

---

## 3. Get the project and run it on your computer (localhost)

1. Unzip `Vittaro-sitting8b.zip` somewhere easy, for example `Documents`. You get a folder named `vittaro`.
2. In your terminal, go into that folder. Replace the path with where you put it.
   - Windows: `cd $HOME\Documents\vittaro`
   - Mac/Linux: `cd ~/Documents/vittaro`
3. Install the project's helper packages. This needs internet and takes about a minute:
   ```
   npm ci
   ```
   You should see a line like "added 100 packages". Warnings in yellow are fine. Red `ERR!` lines are not; see Troubleshooting.
4. Run the automated tests:
   ```
   npm test
   ```
   At the end you should see `# pass 104` and `# fail 0`. If you see fails, copy the text and send it to me.
5. Start the app on your computer:
   ```
   npm run serve
   ```
   You should see `Vittaro is running at http://localhost:5173/`.
6. Open Google Chrome and go to `http://localhost:5173/`. You see the app's setup. Resize the window to be narrow, or press F12 then click the phone icon, to see it like a phone.
7. To see the sample-data demo, open `http://localhost:5173/?mode=demo`. The demo PIN is `1234`.
8. To stop, click the terminal and press Ctrl+C.

Notes about localhost:

- Your real data on localhost is stored inside Chrome for that address only. To start fresh, press F12, open the **Application** tab, choose **Storage**, and click **Clear site data**.
- Do not put real finances in the localhost version. It is for trying things out. The real place for your data is the phone app.
- Fingerprint, backups, SMS and widgets do not exist on localhost. Tapping them shows a message saying they come in the Android app or a later build.

---

## 4. Put the project on GitHub

1. Sign in at https://github.com.
2. Click the **+** at the top right, then **New repository**.
3. Repository name: `vittaro`. Choose **Public**. Do **not** tick "Add a README", "Add .gitignore" or "Choose a license". Click **Create repository**.
4. In your terminal, inside the `vittaro` folder, type these lines one by one:
   ```
   git init
   git branch -M main
   git add .
   git commit -m "Vittaro sitting 8"
   git remote add origin https://github.com/udaythakur7469/vittaro.git
   git push -u origin main
   ```
5. The first push opens a browser window asking you to sign in to GitHub. Sign in and approve.
6. Refresh your repository page. You should see your files, including a folder called `.github`.

The project does not include the licence text file, because it must be the official GPL text. Add it on GitHub: go to **Add file > Create new file**, name it `LICENSE`, click **Choose a license template**, pick **GNU General Public License v3.0**, click **Review and submit**, then **Commit changes**. (This keeps the licence text exactly as GitHub provides it.) Afterwards, run `git pull` in your terminal so your computer has the file.

---

## 5. Create your signing key (once, and keep it forever)

Android only accepts updates to an app if they are signed with the **same key** as the version already installed. If you lose this key you can never update the installed app; you would have to uninstall it and lose its data. So this step matters.

1. Open a terminal (on Windows, **Git Bash**) and go to a safe folder that is **not** inside the `vittaro` folder. For example: `cd ~/Documents`
2. Make the key and its certificate. Copy this as one line and press Enter:
   ```
   openssl req -x509 -newkey rsa:4096 -sha256 -days 10000 -nodes -keyout key.pem -out cert.pem -subj "/CN=Vittaro/O=Vittaro/C=IN"
   ```
   It prints some dots and a few lines. That is normal. Two files, `key.pem` and `cert.pem`, now exist.
3. Pack them into one password-protected file:
   ```
   openssl pkcs12 -export -inkey key.pem -in cert.pem -name vittaro -out vittaro.p12
   ```
   It asks for a password twice. Choose a long one and **write it down on paper**. Nothing appears while typing; that is normal. The name `vittaro` after `-name` is your key alias; keep it exactly.
4. Delete the loose files (`key.pem` holds the same secret *without* a password):
   ```
   rm key.pem cert.pem
   ```
5. You now have **`vittaro.p12`**. **Make two copies** on different places (for example a USB stick and a private cloud folder) and keep the password. Never upload this file to GitHub and never send it to anyone, including me.
6. Check the file is good: `openssl pkcs12 -info -in vittaro.p12 -noout` asks for the password and prints "MAC verified OK" (with some other lines). If it says "invalid password" or "error", redo steps 3 to 4 (you can only do step 4 again after making `key.pem` again in step 2).

*If you already have Java:* `keytool -genkeypair -v -keystore vittaro.p12 -storetype PKCS12 -alias vittaro -keyalg RSA -keysize 4096 -validity 10000` makes the same kind of file. Use the same password for the file and the key when it asks.

---

## 6. Add the four secrets to GitHub

GitHub needs your key to sign the APK. It stores it as encrypted "secrets".

1. Turn the key file into text:
   - **Windows (PowerShell)**: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("vittaro.p12")) | Set-Clipboard`
   - **Mac**: `base64 -i vittaro.p12 | pbcopy`
   - **Linux**: `base64 -w0 vittaro.p12` and copy the output.
   The text is now on your clipboard (or on screen on Linux).
2. On GitHub open your repository, then **Settings**, then **Secrets and variables** on the left, then **Actions**.
3. Click **New repository secret**. Name: `VITTARO_KEYSTORE_BASE64`. Value: paste the text. Click **Add secret**.
4. Add three more secrets the same way:
   - `VITTARO_KEYSTORE_PASSWORD` = the password from step 5.3
   - `VITTARO_KEY_ALIAS` = `vittaro`
   - `VITTARO_KEY_PASSWORD` = **the same password again**. This kind of key file has only one password, so both secrets must hold exactly the same text.
5. You should now see four secrets listed. Names must match exactly.

---

## 7. How the automatic build works, and getting your first APK

What you set up behaves like this:

- **Every time you push changes to `main`**, GitHub runs the tests and builds a signed APK. The APK is attached to that run as a download ("artifact"). It is not a public release, so there are no beta releases.
- **Only when you push a version tag** such as `v0.1.0` does GitHub also publish a public Release with the APK. This is how you publish an official version.
- Android never installs updates silently for apps outside the Play Store. After a new build you download the APK and tap **Install** once. Because it uses the same signing key, it updates in place and keeps your data.

Get your first APK:

1. Open your repository on GitHub and click the **Actions** tab.
2. The push in step 4 started a run called **Build Vittaro**. Click it. The first time it fails, because the secrets did not exist yet. Now that you added them, click **Re-run all jobs** at the top right.
3. Wait until you see two green ticks (about 8 to 15 minutes the first time). Red crosses mean something failed. Click the red job to see why, and see Troubleshooting.
4. Scroll to the bottom of the run page, to **Artifacts**. Click `Vittaro-0.1.0-build.…` to download a zip. Unzip it. Inside is `Vittaro-….apk`.

Publishing an official release (later, when you are happy):
```
git tag v0.1.0
git push origin v0.1.0
```
GitHub builds and creates a Release with the APK under the repository's **Releases** section.

Making changes later: edit files, then
```
git add .
git commit -m "Describe what you changed"
git push
```
GitHub rebuilds. Run `npm test` on your computer first so you find mistakes before pushing.

---

## 8. Install the APK on your phone

1. Get the `.apk` onto the phone: email it to yourself, put it on Google Drive, or connect the phone with a cable and copy it into the **Download** folder.
2. On the phone open **Files** (or **My Files**) and tap the APK.
3. Android says it blocks installs from this source. Tap **Settings**, switch on **Allow from this source**, press Back.
4. Tap **Install**. If Google Play Protect says it is an unknown developer, tap **More details** then **Install anyway**. This warning appears for every app that is not from the Play Store.
5. Tap **Open**. You see the Vittaro setup.
6. Choose your lock, write your recovery key on paper, and finish.

**If Android will not let you turn on message reading** (Android 13 and newer, for apps not from the Play Store): open **Settings > Apps > Vittaro**, tap the three dots at the top right, tap **Allow restricted settings**, confirm with your fingerprint or PIN, then go back into Vittaro and turn on **Read bank messages** under **More > Teach Vittaro**.

Later, to turn the unknown-source permission off again, go to **Settings > Apps > Special access > Install unknown apps** and switch it off for Files.

---

## 9. Phone checklist (please run this and tell me the result)

I could not run these. Tick each one and send me what fails.

**Basics**
1. The app icon is the peacock and gold V on the home screen.
2. Setup completes with a 4-digit PIN and shows a recovery key.
3. Close the app from the recent apps list, open it again: it asks for the PIN. A wrong PIN is refused. The right PIN opens.
4. Enter a wrong PIN five times: you are made to wait 30 seconds.
5. Add an account, then an entry. Close and reopen, unlock: both are still there.
6. Use the keyboard when adding an entry: nothing is hidden behind it. Press Back inside screens: it goes back one screen.

**New in this sitting**
7. Screenshot block: try to take a screenshot. It should be refused. Open the recent apps list: Vittaro's preview should be blank. Then switch **Hide app in recent apps** off in the security page and check a screenshot now works.
8. Quick unlock: in setup (or later, in the security page) turn on Fingerprint. Close and reopen the app: the fingerprint icon on the PIN pad opens the app after your fingerprint. Cancel the prompt: the PIN pad still works. Wrong PIN tries are not used up by the fingerprint.
9. Add a fingerprint in Android settings, then open Vittaro: quick unlock should turn itself off with a message, and your PIN should still open the app.
10. Backup: **Backup and restore > Back up now**. Android's file picker opens. Save the file to Downloads. A `.vittaro` file appears. Open it in a text app: you must see only scrambled text, none of your data.
11. Restore: add one new entry, then **Restore from a file**, choose that backup, type your PIN. The new entry disappears (it was after the backup) and a "safety copy" file is saved. Try a wrong PIN: nothing changes.
12. Export all entries (CSV) opens the file picker; open the CSV in a spreadsheet app.
13. Message reading: under **More > Teach Vittaro** turn on **Read bank messages** and allow the Android prompts. Send yourself a test: ask a friend, or use your bank's own alert for a small payment. Within a few seconds of unlocking the app, a "to review" item should appear. A notification that says only "Transaction to review" should appear if the app was closed.
14. With the app **locked**, receive a bank message. Unlock the app: the message should appear then.
15. Receive an OTP message from your bank: nothing should appear for it.
16. Install a second build over the first: your data is still there.

If a bank message does not show up or is read wrongly, send me the message with your private details replaced (change account digits, names and amounts to made-up ones, but keep every other word and symbol exactly). Also tell me the sender name shown on the phone (for example `AD-HDFCBK-S`).

**New in Sitting 3**
17. Protection mode: switch Strong to Easy, choose a backup password, save the safety backup file. Close and reopen: PIN works. Switch back to Strong: a new recovery key is shown; write it down. Check Backup and restore still works in both modes.
18. Notifications: allow notifications. Set the daily nudge time to two minutes from now (Preferences) and close the app. A "Anything to add from today?" notification should arrive within a few minutes. It must not show amounts on the lock screen.
19. Widget: add the Vittaro widget. It shows dots. Switch on "Show amounts on widget" in the widget page, unlock the app, wait a few seconds: it shows the amount. Lock the app: the amount stays. Switch it off: dots.
20. Automatic backup: Backup and restore > Daily, choose a folder in Documents. A `Vittaro-auto-....vittaro` file should appear in it within a few seconds.
21. About page: the APK SHA-256 and certificate SHA-256 are real (not the sample ones). Write them down after each build so you can compare.
22. PDF: open a weekly summary and tap Export PDF, save it, open it in a PDF viewer.
23. Update check: About > Check for updates says you have the latest version (or a newer one if you published one).
24. Exchange rates: add an entry in US dollars; the rate used should be close to today's real rate. If it looks like the old sample rate (85.2 for a dollar), rates are not updating; tell me.
25. Lent & borrowed: record that you lent someone money 13 days ago (edit the date), close the app. A "Someone still owes you money" notification should arrive the next day around 11:00. Record the money as received and it must stop.
26. Background alert: set a small budget for one category, press Home so Vittaro goes to the background (do not close it), then confirm a bank message that crosses 100%. A "Budget alert" phone notification should appear.
27. Argon2id: lock and unlock the app a few times. Note how long unlock takes and whether it ever fails or the app restarts. The first unlock after updating from 0.4.0 also upgrades the lock; the PIN must be typed (not fingerprint).
28. Teaching: from another phone (or the Messages app) send yourself nothing; instead, when a real message from an unknown bank arrives, open it in Vittaro, tap Teach Vittaro and follow the three steps. Then check that the next message from that bank is filled in without teaching. Check More > Teach Vittaro > Formats you taught shows it, and the remove button works.
29. Closed-app budget alert: turn on bank messages, set a small food budget (for example Rs 500) and a small total budget, and teach one food merchant. Unlock Vittaro once (this saves the sheet), then close it completely. Have a bank send a debit message for that merchant that takes you past 80%. A "Budget alert" notification should arrive. A second message that takes you past 100% should give another.
30. Unusual spending: same setup, then a debit more than three times your usual for that category and over Rs 1,000. An "Unusual spending" notification should arrive.
31. Off switch: Notifications > Budget and unusual-spending alerts off, close the app, send another debit message: no alert. The message should still be waiting for review when you open Vittaro.
32. Quiet hours: set quiet hours to include the current time, repeat step 29: the alert should arrive when quiet hours end.
33. Widget buttons: add the widget (remove and re-add it if it was already on your home screen). Tap "+ Expense": Vittaro opens at the lock screen, and after you unlock it shows the Add screen set to Expense. Close it, tap "+ Income": same, set to Income. Tap the rest of the widget: Vittaro just opens.
34. First launch after installing: the app shows its welcome/setup screen with the correct colours and fonts (not a white screen).

---

## 10. Things I decided that you did not explicitly see in the demo

These are new screens or behaviours because the demo could not show them. They follow the demo's style. Tell me if you want any changed:

- A password lock screen (the demo only showed a PIN pad).
- The "Forgot PIN" screen where you type the recovery key and then choose a new PIN.
- Empty-state cards on Home, Activity, Insights, Accounts, Goals, Bills and Lent & Borrowed.
- A "Switch protection mode" pop-up that asks for your PIN or password (and a backup password when going to Easy).
- A real About page with the installed app's own fingerprints instead of sample ones.
- A "Read bank messages" switch at the top of More > Teach Vittaro.
- A "Restore from a file" row and pop-up on the backup page, and backup files that you save with Android's own file picker.
- A "New goal" pop-up and a plus button on Goals (the demo had goals but no way to create one).
- The real app starts empty. Sample data exists only in demo mode.
- The "Demo tools" row is hidden in the real app.
- The recovery key is confirmed with a tick box, as in the demo. The written plan said "re-enter part of the key". The demo wins unless you say otherwise.
- Accounts you add show "Added by you" instead of a made-up account number.

---

## 11. Troubleshooting

- **`npm ci` fails with "network" errors**: check your internet, or a company or school network blocking npm. Try another network.
- **`npm test` fails**: send me the last 30 lines.
- **Actions: "The secret VITTARO_KEYSTORE_BASE64 is missing"**: section 6 was not completed, or the name has a typo.
- **Actions: "keystore was tampered with, or password was incorrect"**: a password secret does not match the one used in section 5, or `VITTARO_KEYSTORE_PASSWORD` and `VITTARO_KEY_PASSWORD` are not exactly the same text. Re-add both secrets with the same password.
- **Actions: Gradle or Android errors**: this is the first time the Android part compiles anywhere, so this is the most likely place for a first-time problem. Send me the red error text from the failed step and I will fix the project.
- **Phone says "App not installed"**: an older copy signed with a different key is installed. Uninstall it (this deletes its data) and install again. Always use the same key from section 5.
- **Forgot PIN and lost the recovery key** (Strong mode): the data cannot be recovered. That is the point of Strong mode.

---

## 12. Project map (for later)

- `src/js/` the app code, in the order it is joined: config, vault (encryption), store (saving), the demo's data, the SMS parser `12-sms.js`, screens, sheets, actions, then the real-app layers: `45-app.js` (lock, setup, saving), `46-sms-app.js` (staging messages), `47-backup.js` (backup, restore, CSV), `48-native.js` (the bridge to Android), `49-mode.js` (switch protection), `50-net.js` (rates, updates), `51-pdf.js`, `52-remind.js` (reminders, widget), `53-autobackup.js`.
- `android/app/src/main/java/.../` the Android layer: `VittaroNativePlugin.java`, `SmsReceiver.java`, `SmsQueue.java`, `Reminders.java`, `SafeWidget.java`, `MainActivity.java`.
- `src/js/54-teach.js` (taught bank formats), `55-alertsheet.js` (closed-app alert sheet); `src/vendor/argon2.js` the bundled Argon2id library. Java: `SmsParser.java`, `AlertLogic.java`, `AlertEngine.java` (closed-app alerts).
- `LICENSE`, `README.md`, `SPEC.md`, `PRIVACY.md`, `NOTICE.md`, `CHANGELOG.md`, `licenses/` the repository documents.
- `tests/browser/smoke.mjs` the real-Chrome test; `tests/java/` helper for the Java-versus-JavaScript check.
- `src/css/app.css` the demo's styles plus a small block for the real app.
- `reference/` the frozen approved demo. The parity test compares against it. Do not edit.
- `tests/` the automated tests.
- `android/` the Android project. `.github/workflows/build.yml` the automatic build.
- Licence: GPL-3.0-or-later. Package ID: `io.github.udaythakur7469.vittaro`. You can change the package ID freely only until the public 1.0.0 release.
- I have not checked that the name "Vittaro" is free on GitHub, in app stores, as a domain, or as a trademark. Please check before 1.0.0.
