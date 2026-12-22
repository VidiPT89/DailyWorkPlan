# 📅 DailyWorkPlan

> Free, open-source online bookings for small businesses in any line of work: a public booking page for clients, and an agenda for the owner on the web, iPhone and iPad.

[Report Bug](https://github.com/VidiPT89/DailyWorkPlan/issues) · [Request Feature](https://github.com/VidiPT89/DailyWorkPlan/issues)

<p align="center"><img src="web/docs/icon.png" width="128" alt="DailyWorkPlan icon"></p>

| Agenda | Page of a business | iOS app |
| --- | --- | --- |
| ![Agenda with one column per person](web/docs/agenda.png) | ![Public page of an invented studio](web/docs/page.png) | ![Agenda on iPhone](ios/docs/agenda.png) |

One website serves every business. Each owner creates an account, picks a line of work (barber, beauty, tutoring, studio…) and gets a ready page with services and hours. Clients book without an account and get a private link to move or cancel. The businesses and people in the pictures are invented.

## ✨ Features

- ✅ Public page for each business, with photos, colour, opening hours and a QR code
- ✅ Clients book several services at once and move or cancel with a private link
- ✅ Two people can never take the same time: the database itself refuses it
- ✅ Agenda by day and by person, with drag to move, blocked time and repeating bookings
- ✅ Team members with their own services, hours and days off, plus Portuguese holidays
- ✅ Confirmation, reminder and "book again" emails, through a queue that retries
- ✅ Clients list with notes, import from Excel, Google or Outlook, export and erase (GDPR)
- ✅ WhatsApp reminder with the message already written
- ✅ Summary of bookings, no-shows and busiest services
- ✅ Portuguese and English, light and dark mode
- ✅ Native iOS app with an offline demo, notifications and a saved copy of the agenda

## 🛠️ Tech Stack

| Category | Technology |
| -------- | ---------- |
| Website | Next.js, React, TypeScript, Tailwind CSS |
| Data | PostgreSQL |
| Email | Nodemailer (any SMTP provider) |
| iOS | SwiftUI, Swift 6, iOS 18+, XcodeGen |

## 🚀 Quick Start

| Folder | What it is | Guide |
| --- | --- | --- |
| [`web`](web) | Website, API and database | [web/README.md](web/README.md) |
| [`ios`](ios) | iPhone and iPad app for the owner | [ios/README.md](ios/README.md) |

```bash
git clone https://github.com/VidiPT89/DailyWorkPlan.git
cd DailyWorkPlan/web
npm install
npm run dev
```

Open http://localhost:3400. Then open `ios/DailyWorkPlan.xcodeproj` in Xcode to run the app against it.

## 🧪 Testing

```bash
cd web
npm test            # unit tests
npm run test:api    # API tests against a throwaway database
```

The iOS tests run from Xcode with `⌘U`.

## 📄 License

Released under the [MIT License](LICENSE).

## 👨‍💻 Author

**David Arsénio Martins**

- 🌐 Website: [ividi.dev](https://ividi.dev)
- 🐙 GitHub: [@VidiPT89](https://github.com/VidiPT89)

## 🤝 Contributing

Issues and pull requests are welcome.

---

<p align="center">Developed by <a href="https://ividi.dev">David Arsénio Martins</a></p>
<p align="center">⭐ Star this repository if it helps you build something similar.</p>
