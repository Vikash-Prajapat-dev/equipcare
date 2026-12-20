# EquipCare admin guide

For the person who installs and looks after EquipCare in a hospital or nursing
home. You do not need to be a programmer, but you will type a few commands.

- [1. What you need](#1-what-you-need)
- [2. Install](#2-install)
- [3. First setup](#3-first-setup)
- [4. Add your equipment](#4-add-your-equipment)
- [5. Label the equipment](#5-label-the-equipment)
- [6. Daily use](#6-daily-use)
- [7. Maintenance and calibration](#7-maintenance-and-calibration)
- [8. Reports and audits](#8-reports-and-audits)
- [9. People and passwords](#9-people-and-passwords)
- [10. Backups](#10-backups)
- [11. Updating](#11-updating)
- [12. When something goes wrong](#12-when-something-goes-wrong)

## 1. What you need

- A computer that stays switched on, with at least 2 GB of RAM. Windows with
  Docker Desktop, or Ubuntu with Docker Engine and Compose.
- [Git](https://git-scm.com/downloads), or a downloaded copy of the project.
- A fixed address for that computer on the hospital network, such as
  `192.168.1.10`. Ask whoever looks after your router.
- Internet for the first install and for updates. Daily use needs only the
  hospital network.

**No patient data.** EquipCare has no place for it. Do not type patient names or
numbers into fault reports or notes.

## 2. Install

Open a terminal (PowerShell on Windows) and run:

```sh
git clone https://github.com/Vikash-Prajapat-dev/equipcare
cd equipcare
cp .env.example .env
```

On Windows PowerShell the last line is `Copy-Item .env.example .env`.

Open the file `.env` in a text editor and set these **before the first start**:

| Setting | What to put |
| --- | --- |
| `POSTGRES_PASSWORD` | A long password of letters and numbers only. |
| `DATABASE_URL` | Replace `change-me` with the same password. |
| `APP_URL` | `http://` your computer's network address, then `:3007`. |
| `BACKUP_PASSPHRASE` | 12 characters or more. Write it down and keep it away from this computer. |

Changing `POSTGRES_PASSWORD` after the first start does not change the database's
password, and the app will stop connecting. Set it first.

Start it, then create your admin login:

```sh
docker compose up -d --build
docker compose exec app npm run create-admin -- --phone 9876543210 --name "Your Name" --hospital "Your Hospital"
```

The second command prints a password once. Open `http://<computer-address>:3007`,
log in with your phone number and that password, then change it under
**My account**.

To try the app with invented data first, install it on a test computer and run
`docker compose exec app npx prisma db seed` in place of `create-admin`. Do not
load demo data into the installation you will use for real: records cannot be
deleted.

If phones cannot open the address, allow incoming connections on port 3007 in the
computer's firewall. In Docker Desktop, also turn on **Start Docker Desktop when
you sign in**, so the app returns after a restart.

## 3. First setup

Do these in order, from the menu.

1. **Departments**: add each department, then its locations (for example ICU,
   then ICU Bay A).
2. **Categories**: add types of equipment (ventilator, infusion pump). For each,
   choose the risk class and how often maintenance and calibration are due.
3. **Vendors**: add the companies that sell or service your equipment.
4. **Users**: add your biomedical engineers and department heads.

| Role | Can do |
| --- | --- |
| Admin | Everything, including users, setup, import, audit log and export. |
| Biomedical engineer | Equipment, fault tickets, maintenance, labels and reports. |
| Department head | Sees their own department's equipment, tickets and reports. Changes nothing. |

## 4. Add your equipment

**One at a time:** **Equipment > Add equipment**.

**From Excel:** open **Import**, download the template, and copy your list into
it. In Excel choose **Save As > CSV UTF-8**. Then choose the file, press
**Check file**, fix any lines it lists, and press **Import**.

- `name`, `category`, `department` and `location` are required.
- Dates are written `DD-MM-YYYY`.
- Leave `tag` empty to have numbers given automatically (EQ-000001, ...).
- One wrong line stops the whole import, so nothing is half added.
- Tick **Create departments, locations, categories and vendors that do not exist
  yet** to skip adding them by hand. Check spellings in the preview.
- Give a serial number or tag on every row, so the same file cannot add a device
  twice.

Equipment is never deleted. When a device is scrapped, an admin edits it and sets
its status to **Decommissioned**. Deal with its open fault tickets first.

## 5. Label the equipment

Check that `APP_URL` in `.env` holds the computer's network address. The QR codes
contain it, so labels printed with the wrong address have to be printed again.

Go to **Equipment > Print QR labels**, choose an A4 sheet or 50 x 25 mm labels,
and print. Filter the equipment list first to print one department. Stick each
label where it can be scanned without moving the device.

## 6. Daily use

**Reporting a fault (anyone, no login):** scan the label with the phone camera,
tap **Report a fault**, choose or type the problem, set how urgent it is, and
send. A photo, name and phone number are optional.

A report does not by itself mark the device as out of use. The engineer does that.

**Working a ticket (engineer):** open **Tickets** and choose one.

| Status | Meaning |
| --- | --- |
| Open | Reported, nobody has taken it. |
| Assigned | An engineer is responsible for it. |
| In progress | Being worked on. You must say whether the device can be used. |
| Waiting for parts | Stopped until a part or vendor arrives. |
| Resolved | Fixed. Write what was done. |
| Closed | Checked and finished. It cannot be reopened. |

A resolved ticket can go back to **In progress** if the fault returns. Time out
of use counts from when the fault was reported, and lowers uptime.

Use **Record a repair** to log the date, parts and cost.

## 7. Maintenance and calibration

- **For one device:** open it and press **Add schedule**.
- **For a whole category:** **Maintenance > Schedule a category**.

Give a checklist, one step per line. **Maintenance** lists what is overdue, what
is due in the next 30 days, and a month calendar.

When the work is done, press **Record work**, mark each step OK or Not OK, add
cost and parts, attach the service report if you have one, tick the confirmation
and save. The next due date is counted from the date the work was actually done.

A saved record cannot be edited. If it is wrong, add another record that
explains the correction.

**Maintenance > Warranty and AMC** lists contracts ending within 90, 60 and 30
days.

## 8. Reports and audits

**Reports** shows uptime, mean time to repair, repeat failures (3 or more faults
in 90 days), cost, overdue work and equipment due for replacement. Each table can
be downloaded as a CSV file that opens in Excel.

**Audit pack:** in **Reports**, choose a department, or open one device and press
**Audit pack**. Then press **Print or save as PDF**. Each device gets its own page
with its history and signature lines.

EquipCare keeps records that help you show an assessor your maintenance history.
It does not certify your hospital or guarantee that you pass.

## 9. People and passwords

- **Someone leaves:** **Users**, open their name, **Deactivate**. Their work
  history stays.
- **Forgotten password:** an admin opens the person under **Users** and sets a new
  password.
- **The only admin forgot theirs:**
  `docker compose exec app npm run create-admin -- --phone 9876543210 --reset`
- **Personal data requests:** on the same screen you can download a person's data,
  or erase their name and phone number. Erasing cannot be undone.
- After five wrong passwords, that login waits 15 minutes.

The **Audit log** shows who logged in and who changed what.

## 10. Backups

With `BACKUP_PASSPHRASE` set, a backup of the database and uploaded files is
written to the `backups` folder every night at 2 am, or when the computer is next
on. It is encrypted and kept for 14 days. The admin dashboard warns when backups
stop.

**Copy that folder to another computer or a USB drive every week.** A backup on
the same disk is lost with the disk. Without the passphrase nobody can read it.

```sh
docker compose run --rm backup now     # back up immediately
docker compose run --rm backup list    # see the backups
```

To restore one:

```sh
docker compose stop app
docker compose run --rm backup restore equipcare-YYYYMMDD-HHMMSS.tar.gpg --yes
docker compose up -d
```

The records that were replaced are kept in a database named
`before_restore_<time>`. Practise a restore on a test computer once, before you
need it.

## 11. Updating

Back up first, then:

```sh
docker compose run --rm backup now
git pull
docker compose up -d --build
```

Database changes are applied automatically when the app starts.

## 12. When something goes wrong

| Problem | What to do |
| --- | --- |
| The page does not open | Check Docker is running, then `docker compose ps`. Then `docker compose logs app`. |
| `http://<address>:3007/api/health` says the database is not ok | `docker compose restart db app`. |
| Phones cannot open it | Same Wi-Fi or network? Firewall allows port 3007? Does the computer still have the same address? |
| A scanned label opens nothing | `APP_URL` was wrong when it was printed. Fix it, run `docker compose up -d`, print again. |
| No live camera on the Scan screen | Browsers allow it only over HTTPS. Take a photo of the label or type its number, or use the phone's own camera app. |
| "Too many reports from here" | The limit is 5 an hour from one address for each device. Call the biomedical team. |

Never run `docker compose down -v`: the `-v` deletes your records and uploaded
files.
