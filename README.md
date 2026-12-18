# Retirement Countdown

A phone-friendly web app showing the number of **working days left until retirement**.
No accounts, no server: everything stays in your browser's storage.

## Features
- Last day of work, regular work week, repeating days off (e.g. every second Friday)
- Built-in holidays for any year: Canada federal public service, Ontario, US federal
- Holidays on a non-working day can move to your next working day
- Import holidays from `.ics` or `.csv`; add or untick single holidays
- Vacation and other leave by date range, half days, and unbooked leave
- Annual and one-time leave pools per person (calendar or Apr–Mar leave year), reduced when you book time off
- Rotating vacation scenes behind the countdown (original SVG artwork in `images/`; per-person on/off)
- Calendar view with tap-to-select ranges
- Export / import a JSON backup
- A second profile for a partner with a different schedule, shared days off,
  and send / receive of one person's schedule (manual, no server)
- Optional automatic sync through an encrypted file in a private GitHub repo
- Works offline and installs to the home screen

## Use it on a phone
Host the folder on any HTTPS site (for example GitHub Pages), open the address, then:
- **iPhone (Safari):** Share → Add to Home Screen
- **Android (Chrome):** ⋮ → Add to Home screen / Install app

Add it to the home screen *before* entering your data. On iPhone the installed app
keeps its own storage, and Safari can clear data for sites that go unused.

## Automatic sync
1. Create a **private** repo just for data, e.g. `retirement-countdown-data`.
2. Create a fine-grained token limited to that repo, with **Contents: Read and write**.
   Use one token per phone so either can be revoked.
3. In Settings → Sync, enter the repo, token and a shared password on each phone.

The file is encrypted on the phone (AES-GCM, PBKDF2). The token and password are kept
in that phone's browser storage and are never part of a backup file. The newest edit of
each person's schedule wins.

## Holiday file formats
`.ics` calendar files, or `.csv` / text with one `YYYY-MM-DD,Name` per line.
Imported dates are used exactly as written.

## Development
`node --test test/core.test.js`
