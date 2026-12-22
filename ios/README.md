# 📱 DailyWorkPlan for iOS

> The agenda of a small business on iPhone and iPad: bookings, clients, team and public page.

<p align="center"><img src="docs/icon.png" width="128" alt="DailyWorkPlan icon"></p>

| Agenda | Drag to move | Summary |
| --- | --- | --- |
| ![Agenda with one column per person](docs/agenda.png) | ![Confirming a new time after dragging](docs/move.png) | ![Summary of the last 30 days](docs/summary.png) |

The people in the pictures are invented and come from the demo inside the app.

## ✨ Features

- ✅ Agenda by day and by person, with the number of bookings of each day of the week
- ✅ Hold and drag a booking to another time or person
- ✅ New bookings with one or several services, and blocked time
- ✅ Bookings that repeat every 1, 2 or 4 weeks, and the rest of a series cancelled together
- ✅ Clients imported from Contacts without giving access to the whole list, and suggested in a new booking
- ✅ Reminder on WhatsApp with the message already written
- ✅ Notifications before each booking, made on the device
- ✅ This week and the next two stay readable without a connection
- ✅ Clients with history, private notes, export and removal
- ✅ Summary with charts
- ✅ Services, team, hours, days off, booking rules, automatic emails, public page and QR code
- ✅ Demo with an invented business, without an account
- ✅ English and Portuguese, light and dark, iPhone and iPad

## 🛠️ Tech Stack

| Category | Technology |
| --- | --- |
| Interface | SwiftUI, Swift Charts |
| Language | Swift 6, strict concurrency |
| System | iOS 18 or later |
| Project | XcodeGen |
| Tests | Swift Testing, XCTest |

No outside libraries.

## 🚀 Quick Start

You need Xcode and the DailyWorkPlan website running on the same computer (`npm run dev` in the [`web`](../web) folder). The demo works without it.

```bash
cd ios
xcodegen generate   # only after changing project.yml
open DailyWorkPlan.xcodeproj
```

The debug build talks to `http://localhost:3400`. Set `API_BASE_URL` for Release in `project.yml` before the first release build. To run on a real device, add your own `DEVELOPMENT_TEAM` to `project.yml`.

## 📖 Usage

- **Try the demo** on the first screen opens an invented business. `Sources/Demo.swift` answers in place of the server and keeps everything in memory.
- Notifications are chosen in **Settings**. They follow what the app last saw, so they are updated each time it opens.
- Without a connection the agenda shows what was saved, with the date. Changes need a connection. The saved copy is encrypted by iOS while the device is locked, stays out of backups and is deleted on log out.

## 🧪 Testing

`Cmd+U` in Xcode. `FlowTests` and `NoticeTests` need the website: they create their own account and delete it at the end. `NoticeTests` waits for two real notifications, which takes about a minute and a half. `DemoTests` works without it. The launch argument `-skipIntro` opens the app without the presentation.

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
