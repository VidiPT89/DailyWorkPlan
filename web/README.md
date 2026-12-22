# 📅 DailyWorkPlan

> Online bookings for small businesses in any line of work: a public page for clients and an agenda for the owner.

<p align="center"><img src="docs/icon.png" width="128" alt="DailyWorkPlan icon"></p>

| Agenda | Summary |
| --- | --- |
| ![Agenda with one column per person](docs/agenda.png) | ![Summary of the last 30 days](docs/summary.png) |
| **Page of a business** | **Booking on a phone** |
| ![Public page of an invented studio](docs/page.png) | <img src="docs/phone.png" width="260" alt="Choosing two services on a phone in dark mode"> |

The businesses and people in the pictures are invented. The iOS app is in the [`ios`](../ios) folder and uses the API of this one.

## ✨ Features

- ✅ Public page for each business, with photos, colour, opening hours and a QR code
- ✅ Clients book without an account, choose several services at once, and move or cancel with a private link
- ✅ Two people can never take the same time: the database itself refuses it
- ✅ Agenda by day and by person, with bookings dragged to a new time
- ✅ Team, each with their own services, hours and days off
- ✅ Client list with history, private notes, data export and removal
- ✅ Summary with bookings, value, no-shows and busy time
- ✅ Bookings that repeat every 1, 2 or 4 weeks
- ✅ Import of clients from Excel or Google, and names suggested in a new booking
- ✅ Reminder on WhatsApp with the message already written
- ✅ Email confirmations and reminders, with a calendar file
- ✅ An email after the visit to book the same again in two taps, which the client can refuse
- ✅ Booking rules: notice, breaks between bookings, holidays
- ✅ Sample pages for four lines of work, clearly marked as invented
- ✅ Sitemap, structured data and a picture for shared links
- ✅ English and Portuguese, light and dark

## 🛠️ Tech Stack

| Category | Technology |
| --- | --- |
| Framework | Next.js 16, React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Database | PostgreSQL 17 |
| Validation | Zod |
| Email | Nodemailer (any SMTP server) |
| Images | sharp |

## 🚀 Quick Start

You need Node.js 24 or later and PostgreSQL 17 (`brew install postgresql@17`).

```bash
cd web
npm install
npm run dev
npm run samples   # optional, in another terminal: creates the sample pages
```

Open http://localhost:3400. The database lives in `.data/`, on port 54329, and does not touch any other PostgreSQL on the computer. Stop it with `npm run db:stop`.

For a real server, set the values listed in `.env.example`. Without SMTP, emails are only stored in the `emails` table. `PROXY_COUNT` is the number of proxies in front of the website: it decides which address counts as the visitor when limiting attempts.

## 📖 Usage

1. Create an account and choose a line of work. Services and hours come filled in.
2. Add photos, colour and team in **Business**.
3. Share the link or print the QR code.
4. Follow the day in **Agenda**. Drag a booking with the mouse, or open it to change the time.

Call `/api/cron/reminders` every 15 minutes with `Authorization: Bearer <CRON_SECRET>`. It sends the reminders and the emails to book again, tries again the emails that the mail server refused and deletes what visitors typed on the sample pages after a day. `npm run samples` can run daily to keep those pages busy.

Run `npm run backup` every day. It saves the whole database in `BACKUP_DIR` and keeps two weeks. To restore one: `pg_restore --clean --if-exists --no-owner -d <DATABASE_URL> <file>`. `/api/health` answers 200 while the website and the database work, for a service that watches it.

## 🔌 API Endpoints

The website uses a cookie. The iOS app sends `x-client: ios` and a bearer token.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/signup`, `login`, `logout`, `forgot`, `reset` | Account and password |
| GET, PATCH | `/api/business` | Details and booking rules |
| GET, POST, PUT, DELETE | `/api/services` | Services |
| GET, PUT | `/api/hours` | Opening hours |
| GET, POST, PUT, DELETE | `/api/staff` | Team |
| GET, POST, DELETE | `/api/time-off` | Days off and holidays |
| GET, POST | `/api/bookings` | Agenda, new booking or blocked time, once or repeated |
| PATCH | `/api/bookings/:id` | Move, change person or status, cancel the rest of a series |
| POST, PUT | `/api/customers`, `detail`, `export`, `erase`, `note`, `import` | Clients |
| GET | `/api/stats?days=30` | Summary |
| GET | `/api/public/:slug/slots?service=&date=` | Free times, for one or several services |
| POST | `/api/public/:slug/bookings` | Booking made by a client |
| GET, POST | `/api/public/manage/:token` | Move or cancel with the private link |
| GET, POST, PUT, DELETE | `/api/images`, `/api/images/order`, `/api/images/:id` | Photos of the page |
| GET | `/api/health` | Is everything working |
| DELETE | `/api/account` | Delete the account and everything in it |

## 🧪 Testing

| Command | Checks |
| --- | --- |
| `npm test` | Free times, breaks, clock changes, holidays, calendar files, contrast, imported lists |
| `npm run test:api` | The whole API, on a production build with a temporary database |
| `npm run typecheck`, `npm run lint` | Types and style |

Where things are:

- `migrations/`: the database. An exclusion constraint refuses two bookings for the same person at the same time.
- `src/lib/areas.ts`: templates by line of work. A new one needs an entry here and its name in the iOS app.
- `src/lib/slots.ts`: which times are free.
- `src/lib/rules.ts`: allowed values for the booking rules. The iOS app has the same lists.
- `src/components/PrivacyText.tsx`: privacy page. Change `PRIVACY_VERSION` when the text changes.

## 📄 License

Released under the [MIT License](../LICENSE).

## 👨‍💻 Author

**David Arsénio Martins**

- 🌐 Website: [ividi.dev](https://ividi.dev)
- 🐙 GitHub: [@VidiPT89](https://github.com/VidiPT89)

## 🤝 Contributing

Found a problem or have an idea? Open an issue with the steps to repeat it and what you expected to happen.

---

<p align="center">Developed by <a href="https://ividi.dev">David Arsénio Martins</a></p>
