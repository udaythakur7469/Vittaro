# Vittaro privacy statement

Vittaro is a spending ledger that works on your phone only. It is not a payment app and it has no accounts, no ads and no trackers.

**What stays on your phone.** Everything you enter, and everything Vittaro reads from bank messages, is stored in one encrypted file on your phone. It is encrypted with a key that is protected by your PIN or password (Argon2id and AES-256-GCM). There is no server, no cloud copy and no analytics. Bank message text is deleted once you confirm or dismiss an entry.

**What Vittaro sends over the internet.** Only two things, at most once a day, after you unlock: a request for currency exchange rates, and a request for the number of the latest Vittaro release on GitHub. Neither request contains anything about you or your data. The servers that answer (jsDelivr and GitHub) can see your phone's network address, as any website can.

**What Android can read without your PIN.** To warn you about budgets while Vittaro is closed, Vittaro keeps a small "alert sheet" in Android's protected storage: budget limits and amounts spent, merchant-to-category rules, typical amounts, and formats you taught for bank messages. It holds no transaction list, no account numbers and no message text. You can switch it off in Notifications and it is deleted. Bank messages waiting for review are kept in the same kind of storage until you unlock.

**Permissions.** Read bank messages (SMS, optional), notifications, fingerprint or face unlock (optional), run after restart (to re-arm reminders), and internet (for the two requests above).

**Backups.** Backups are encrypted files that you choose where to save. Vittaro never uploads them.

**Your control.** You can switch off bank-message reading, the closed-app alert sheet, notifications and automatic backups at any time, and erase everything from within the app.

In-app updates: when you open Updates, Vittaro asks GitHub for the list of releases and the changelog, and downloads an update only when you tap download. Nothing about you is sent.

Once a day, around 5 am, Vittaro asks GitHub for the latest release number to tell you about updates. Nothing about you is sent.
