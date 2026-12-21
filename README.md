# 📅 DailyWorkPlan

> Online booking for local businesses in Cascais — barbers, beauty therapists, physiotherapists, tutors and studios — with a custom diary, email confirmation and a one-hour reminder. Website and iOS app, bilingual PT-PT/EN, with dark, light and system themes.

[Report Bug](https://github.com/VidiPT89/DailyWorkPlan/issues) · [Request Feature](https://github.com/VidiPT89/DailyWorkPlan/issues)

DailyWorkPlan is the booking desk for a local business. A client picks a service, a free hour and leaves a name and email. The diary keeps overlapping hours closed, writes the confirmation, and prepares a reminder one hour before. The businesses in the demo are samples.

## ✨ Features

- ✅ Five sample businesses across Cascais, Estoril, Parede, São João do Estoril and Guincho
- ✅ Services with duration and price, weekly hours, and closed days
- ✅ Open hours on the calendar, with taken times left visible and unavailable
- ✅ Confirmation email kept in the mailbox when SMTP is not configured
- ✅ Reminder one hour before the appointment
- ✅ Clients look up and cancel a booking with the email they used
- ✅ Front desk for the diary and the mailbox, with client emails masked
- ✅ Offer page for local businesses: €1,800 setup + €35/month
- ✅ Short opening presentation, then the app
- ✅ Language in Settings: Português (PT-PT) and English
- ✅ Dark mode, Light mode and System mode, in Settings
- ✅ Native iOS app with the same sample businesses, booking, language and appearance
- ✅ Colour identity inspired by [ividi.dev](https://ividi.dev/)

## 🛠️ Tech Stack

| Category | Technology |
| -------- | ---------- |
| Website | Next.js, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion |
| Data | PostgreSQL, with a local database when `DATABASE_URL` is unset |
| iOS | SwiftUI, iOS 17+, XcodeGen |

## 🚀 Quick Start

**Website**

```bash
git clone https://github.com/VidiPT89/DailyWorkPlan.git
cd DailyWorkPlan
npm install
npm run dev
```

Open the local address shown in the terminal.

**iOS**

```bash
cd ios
xcodegen generate
open DailyWorkPlan.xcodeproj
```

Select the `DailyWorkPlan` scheme and run with `⌘R`.

## 📖 Usage

1. Wait for the opening presentation, or tap **Entrar**.
2. Open a business, choose a service, a day and a free hour, then confirm with name and email.
3. Use **As minhas marcações** with that email to see or cancel the booking.
4. **Balcão** shows the diary and the mailbox.
5. **Definições** holds the language and the appearance.

`GET /api/cron/reminders` writes reminders that are due within the hour.

## 🧪 Testing

```bash
npm test
npm run build
```

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.

## 👨‍💻 Author

**David Arsénio Martins**

🌐 Website: [ividi.dev](https://ividi.dev/)
🐙 GitHub: [@VidiPT89](https://github.com/VidiPT89/)

## 🤝 Contributing

Issues and feature requests are welcome on the [issues page](https://github.com/VidiPT89/DailyWorkPlan/issues).

---

<p align="center">Developed by <a href="https://ividi.dev/">David Arsénio Martins</a></p>
<p align="center">If you like this project, consider giving it a ⭐</p>
