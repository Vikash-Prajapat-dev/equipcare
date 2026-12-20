# Checks by hand, before showing a biomedical engineer

About 45 minutes, with the demo data, a computer and one Android phone or iPhone
on the same Wi-Fi.

## Before you start

- [ ] Copy `.env.example` to `.env`. Set `APP_URL` to this computer's network
      address (run `ipconfig`, use the IPv4 address, add `:3007`) and set
      `BACKUP_PASSPHRASE`. Do not change `POSTGRES_PASSWORD` on an installation
      that has already started.
- [ ] Run `docker compose up -d --build`.
- [ ] On the phone, open `http://<that address>:3007`. If it does not open, allow
      port 3007 in Windows Firewall.

## Report a fault (the thing they will judge first)

- [ ] As Admin, print one QR label (open a device, **QR label**) on paper.
- [ ] Scan it with the phone's own camera. The device name and place appear, with
      no cost or history.
- [ ] Report a fault with a photo taken on the spot. Time it from scan to "Fault
      reported": the target is under 20 seconds.
- [ ] Do the same from **Scan** in the app, with a photo of the label.
- [ ] Turn Wi-Fi off, press Send: a clear message appears and the typing stays.

## Engineer's day

- [ ] Log in as Engineer. The new ticket is on the dashboard and ticket list, with
      its photo.
- [ ] Take it: Assigned, In progress (device unusable), Waiting for parts,
      Resolved, then Closed.
- [ ] **Record a repair** with a part and a cost. The device page shows both.
- [ ] Add a schedule to a device, then record the work. The next due date moves.
- [ ] Record one with a step marked Not OK. It asks for a note.
- [ ] Attach a PDF service report and open it again.
- [ ] Check **Maintenance** (overdue, due soon, calendar) and
      **Warranty and AMC**.

## Admin

- [ ] Add a department, location, category, vendor and user.
- [ ] Log in as that new user.
- [ ] Import a CSV saved from real Excel (**Save As > CSV UTF-8**) with 5 invented
      devices. Then try one with a wrong date: nothing is imported.
- [ ] Deactivate the test user; they can no longer log in.
- [ ] Download the equipment CSV and open it in Excel. Text and rupee amounts
      read correctly.
- [ ] Look at the **Audit log**.

## Department head

- [ ] Log in as ICU head (9000000003). Only ICU equipment and tickets show, and
      there are no edit buttons.

## Reports and printing

- [ ] **Reports**: pick each period. Spot-check one device's uptime against its
      ticket times.
- [ ] Print an audit pack to PDF: one page per device, nothing cut off.
- [ ] Print an A4 label sheet and a 50 x 25 mm label, and scan both from the
      paper.

## Hindi

- [ ] Switch to हिन्दी and go through report, ticket and maintenance screens.
- [ ] Ask a Hindi reader to check the wording. It has not been reviewed.

## Backups and restart

- [ ] Run `docker compose run --rm backup now`, then
      `docker compose run --rm backup list`.
- [ ] Restore it on a test computer (see the admin guide).
- [ ] Restart the computer. The app comes back by itself with the data.

## Questions to ask the engineer

- Which words on these screens would your staff not understand?
- What do you record today that has no place here?
- Are the ticket statuses the ones you actually use?
- Who should be told when a critical fault is reported? (There are no
  notifications yet.)
- What would an assessor ask for that the audit pack does not show?
