import Foundation

/// Answers like the server, with an invented business kept only in memory. Lets anyone try the app without an account.
@MainActor
final class Demo {
    private(set) var files: [String: Data] = [:]
    private var business: Business
    private var services: [Service]
    private var hours: [OpenHours]
    private var bookings: [Booking] = []
    private var pictures: [Picture] = []
    private var timeOff: [TimeOff] = []
    private var team: [Staff]
    private var notes: [String: String] = [:]
    private var contacts: [Customer] = []
    private let days = DayMath(TimeZone(identifier: "Europe/Lisbon")!)

    init(lang: Lang, now: Date = Date()) {
        let pt = lang == .pt
        business = Business(
            name: pt ? "Barbearia Exemplo" : "Sample Barbershop", slug: "demo", area: "barber", timezone: "Europe/Lisbon", locale: lang.rawValue, phone: "", address: "", contactEmail: "ola@example.com",
            about: pt ? "Cortes clássicos e barba à navalha." : "Classic cuts and razor shaves.", accent: "brick", minNotice: 60, cancelNotice: 120, buffer: 0, maxDays: 90, closeHolidays: false, reminderDay: true, reminderHour: false, rebookEmail: true)
        team = [Staff(id: "p1", name: "Zé", active: true, skips: []), Staff(id: "p2", name: "Rita", active: true, skips: ["s2"])]
        services = [
            Service(id: "s1", name: pt ? "Corte de cabelo" : "Haircut", durationMinutes: 30, priceCents: 1200, active: true),
            Service(id: "s2", name: pt ? "Barba" : "Beard", durationMinutes: 20, priceCents: 800, active: true),
            Service(id: "s3", name: pt ? "Corte e barba" : "Haircut and beard", durationMinutes: 45, priceCents: 1800, active: true),
        ]
        hours = (0...6).flatMap { [OpenHours(weekday: $0, open: 540, close: 780), OpenHours(weekday: $0, open: 840, close: 1140)] }
        let people = ["Rui Costa", "Marta Lopes", "Tiago Nunes", "Inês Prata", "André Melo", "Joana Reis", "Pedro Vaz"]
        for (offset, plan) in [-1: [(540, 0), (600, 2)], 0: [(540, 0), (615, 2), (690, 1), (870, 0), (960, 2), (1050, 0)], 1: [(570, 1), (630, 0), (900, 2)], 2: [(600, 0), (1020, 2)]] {
            for (i, (minute, service)) in plan.enumerated() {
                let day = days.add(offset, to: now), start = days.at(minute, on: day), name = people[(i + offset + 7) % people.count]
                add(services[service], start, name: name, status: offset < 0 ? .done : .confirmed, source: i % 3 == 1 ? "manual" : "online", invented: true)
            }
        }
        // A second person, and the last weeks, so that the summary has something to show.
        for offset in -40...3 {
            let day = days.add(offset, to: now)
            for (i, minute) in [555, 630, 855, 945, 1020].enumerated() where (offset + 40 + i * 3) % 4 != 0 {
                let name = people[(offset + 47 + i) % people.count]
                add(services[(offset + 40 + i) % 2 * 2], days.at(minute, on: day), name: name, status: offset < 0 ? ((offset + i) % 11 == 0 ? .no_show : .done) : .confirmed, source: i % 2 == 0 ? "online" : "manual", staff: "p2", invented: true)
                if offset < 0, (offset + i) % 3 != 0 { add(services[(offset + 41 + i) % 3], days.at(minute, on: day), name: people[(offset + 50 + i) % people.count], status: .done, source: "online", invented: true) }
            }
        }
        bookings.append(Booking(id: UUID().uuidString, kind: .block, serviceName: "", priceCents: 0, customerName: "", customerEmail: "", customerPhone: "", note: pt ? "Fornecedor" : "Supplier",
                                startsAt: days.at(720, on: now), endsAt: days.at(780, on: now), status: .confirmed, source: "manual", staffId: "p1"))
    }

    private func add(_ s: Service, _ start: Date, name: String, email: String = "", phone: String = "", note: String = "", status: BookingStatus = .confirmed, source: String = "manual", staff: String = "p1", invented: Bool = false, series: String? = nil) {
        // The invented clients have an email, so that the same one is always the same person.
        let email = invented ? "\(name.split(separator: " ")[0].lowercased().folding(options: .diacriticInsensitive, locale: nil))@example.com" : email
        bookings.append(Booking(id: UUID().uuidString, kind: .booking, serviceName: s.name, priceCents: s.priceCents, customerName: name, customerEmail: email, customerPhone: phone, note: note,
                                startsAt: start, endsAt: start.addingTimeInterval(Double(s.durationMinutes) * 60), status: status, source: source, staffId: staff, seriesId: series))
    }

    func respond(_ path: String, _ method: String, _ body: Data?) throws -> Data {
        let url = URLComponents(string: path)
        let parts = (url?.path ?? "").split(separator: "/").map(String.init)
        let id = parts.count > 1 ? parts[1] : nil
        let query = { (name: String) in url?.queryItems?.first { $0.name == name }?.value ?? "" }
        switch (method, parts.first ?? "", id) {
        case ("GET", "business", _): return try reply(["business": business])
        case ("PATCH", "business", _):
            var all = try object(Self.encoder.encode(business))
            all.merge(try object(body)) { $1 }
            business = try JSONDecoder().decode(Business.self, from: JSONSerialization.data(withJSONObject: all))
            return try reply(["business": business])

        case ("GET", "services", _): return try reply(["services": services])
        case ("POST", "services", _), ("PUT", "services", _):
            var all = try object(body)
            all["id"] = id ?? UUID().uuidString
            let service = try JSONDecoder().decode(Service.self, from: JSONSerialization.data(withJSONObject: all))
            if let i = services.firstIndex(where: { $0.id == service.id }) { services[i] = service } else { services.append(service) }
            return try reply(["service": service])
        case ("DELETE", "services", _): services.removeAll { $0.id == id }

        case ("GET", "hours", _): return try reply(["hours": hours])
        case ("PUT", "hours", _):
            hours = try decode([OpenHours].self, body)
            return try reply(["hours": hours])

        case ("GET", "time-off", _): return try closures()
        case ("POST", "time-off", _):
            let input = try decode([String: String].self, body)
            let new = TimeOff(id: UUID().uuidString, startsOn: input["startsOn"] ?? "", endsOn: input["endsOn"] ?? "", note: input["note"] ?? "", staffId: input["staffId"].flatMap { $0.isEmpty ? nil : $0 })
            timeOff.append(new)
            let taken = bookings.filter { $0.kind == .booking && $0.status == .confirmed && $0.startsAt > Date() && Closures(timeOff: [new]).contains(days.key($0.startsAt), staff: $0.staffId) }.count
            return try closures(conflicts: taken)
        case ("DELETE", "time-off", _):
            timeOff.removeAll { $0.id == id }
            return try closures()

        case ("GET", "images", _): return try reply(["images": pictures])
        case ("POST", "images", _):
            let kind = Picture.Kind(rawValue: query("kind")) ?? .gallery
            if kind != .gallery { pictures.removeAll { $0.kind == kind } }
            let picture = Picture(id: UUID().uuidString, kind: kind)
            pictures.append(picture)
            files[picture.id] = body
            return try reply(["images": pictures])
        case ("PUT", "images", _):
            let order = try decode([String].self, body)
            pictures.sort { (order.firstIndex(of: $0.id) ?? -1) < (order.firstIndex(of: $1.id) ?? -1) }
            return try reply(["images": pictures])
        case ("DELETE", "images", _):
            pictures.removeAll { $0.id == id }
            return try reply(["images": pictures])

        case ("GET", "bookings", _):
            let day = days.calendar.startOfDay(for: days.date(query("from"))), next = days.add(1, to: query("to").isEmpty ? day : days.calendar.startOfDay(for: days.date(query("to"))))
            return try reply(["bookings": bookings.filter { $0.status != .cancelled && $0.startsAt < next && $0.endsAt > day }.sorted { $0.startsAt < $1.startsAt }])
        case ("POST", "bookings", _):
            struct Input: Decodable { var kind: BookingKind; var startsAt: Date; var endsAt: Date?; var staffId, name, email, phone: String?; var serviceIds: [String]?; var note: String; var `repeat`: Repeat? }
            let input = try decode(Input.self, body)
            let chosen = (input.serviceIds ?? []).compactMap { id in services.first { $0.id == id } }
            let service = chosen.isEmpty ? nil : Service(id: "", name: chosen.map(\.name).joined(separator: " + "), durationMinutes: chosen.reduce(0) { $0 + $1.durationMinutes }, priceCents: chosen.reduce(0) { $0 + $1.priceCents }, active: true)
            let end = input.endsAt ?? input.startsAt.addingTimeInterval(Double(service?.durationMinutes ?? 30) * 60)
            let staff = input.staffId ?? team[0].id
            try checkFree(input.startsAt, end, staff)
            let series = input.repeat == nil ? nil : UUID().uuidString
            var skipped: [String] = []
            for i in 0..<(input.repeat?.times ?? 1) {
                let from = days.add(i * 7 * (input.repeat?.weeks ?? 1), to: input.startsAt), until = from.addingTimeInterval(end.timeIntervalSince(input.startsAt)), key = days.key(from)
                if i > 0, (try? checkFree(from, until, staff)) == nil || (service != nil && Closures(timeOff: timeOff).contains(key, staff: staff)) {
                    skipped.append(key)
                    continue
                }
                if let service {
                    add(service, from, name: input.name ?? "", email: input.email ?? "", phone: input.phone ?? "", note: input.note, staff: staff, series: series)
                    continue
                }
                bookings.append(Booking(id: UUID().uuidString, kind: .block, serviceName: "", priceCents: 0, customerName: "", customerEmail: "", customerPhone: "", note: input.note, startsAt: from, endsAt: until, status: .confirmed, source: "manual", staffId: staff, seriesId: series))
            }
            return try reply(["skipped": skipped])
        case ("PATCH", "bookings", _):
            struct Input: Decodable { var status: BookingStatus?; var startsAt: Date?; var staffId: String?; var following: Bool? }
            let input = try decode(Input.self, body)
            guard let i = bookings.firstIndex(where: { $0.id == id && $0.status != .cancelled }) else { throw APIError(code: "not_found") }
            if let start = input.startsAt {
                let end = start.addingTimeInterval(bookings[i].endsAt.timeIntervalSince(bookings[i].startsAt))
                let staff = input.staffId ?? bookings[i].staffId ?? team[0].id
                try checkFree(start, end, staff, except: id)
                (bookings[i].startsAt, bookings[i].endsAt, bookings[i].staffId) = (start, end, staff)
            }
            if let status = input.status { bookings[i].status = status }
            if input.following == true, let series = bookings[i].seriesId {
                for j in bookings.indices where bookings[j].seriesId == series && bookings[j].startsAt > bookings[i].startsAt && bookings[j].status == .confirmed { bookings[j].status = .cancelled }
            }

        case ("POST", "customers", nil):
            let text = try decode([String: String].self, body)["query"] ?? ""
            let people = Dictionary(grouping: bookings.filter { $0.kind == .booking && !$0.customerName.isEmpty }) { $0.customerEmail.isEmpty ? $0.customerName + $0.customerPhone : $0.customerEmail }
            // Most recent first, like the server.
            let recent = people.values.map { $0.sorted { $0.startsAt > $1.startsAt } }.sorted { $0[0].startsAt > $1[0].startsAt }
            let booked = recent.map { Customer(name: $0[0].customerName, email: $0[0].customerEmail, phone: $0[0].customerPhone, bookings: $0.count) }
            let found = (booked + contacts.filter { c in !booked.contains { same($0, c) } })
                .filter { c in text.isEmpty || [c.name, c.email, c.phone].contains { $0.localizedStandardContains(text) } }
            return try reply(Customers(customers: found, more: false))
        case ("POST", "customers", "import"):
            let new = (try decode([String: [Customer]].self, body)["clients"] ?? []).filter { c in
                !contacts.contains { same($0, c) } && !bookings.contains { $0.kind == .booking && same(Customer(name: $0.customerName, email: $0.customerEmail, phone: $0.customerPhone, bookings: 0), c) }
            }
            contacts += new
            return try reply(["added": new.count])
        case ("POST", "customers", "export"): return try reply(["bookings": try mine(body).map { bookings[$0] }])
        case ("POST", "customers", "detail"):
            struct R: Encodable { let bookings: [Booking]; let note: String }
            let c = try decode(Customer.self, body)
            return try reply(R(bookings: try mine(body).map { bookings[$0] }.sorted { $0.startsAt > $1.startsAt }, note: notes[c.email + c.name] ?? ""))
        case ("PUT", "customers", "note"):
            let input = try decode([String: String].self, body)
            notes[(input["email"] ?? "") + (input["name"] ?? "")] = input["note"]
        case ("POST", "customers", "erase"):
            let found = try mine(body)
            if found.contains(where: { bookings[$0].status == .confirmed && bookings[$0].endsAt > Date() }) { throw APIError(code: "has_upcoming") }
            let gone = try decode(Customer.self, body)
            contacts.removeAll { same($0, gone) }
            for i in found { (bookings[i].customerName, bookings[i].customerEmail, bookings[i].customerPhone, bookings[i].note) = ("", "", "", "") }

        case ("GET", "staff", _): return try reply(["staff": team])
        case ("POST", "staff", _), ("PUT", "staff", _):
            struct Input: Decodable { var name: String; var active: Bool; var skips: [String]; var hours: [OpenHours]? }
            let input = try decode(Input.self, body)
            let person = Staff(id: id ?? UUID().uuidString, name: input.name, active: input.active, skips: input.skips, hours: input.hours)
            if let i = team.firstIndex(where: { $0.id == id }) { team[i] = person } else { team.append(person) }
            return try reply(["staff": team])
        case ("DELETE", "staff", _):
            if team.count == 1 { throw APIError(code: "last_staff") }
            if bookings.contains(where: { $0.staffId == id && $0.kind == .booking && $0.status == .confirmed && $0.endsAt > Date() }) { throw APIError(code: "staff_has_bookings") }
            team.removeAll { $0.id == id }
            timeOff.removeAll { $0.staffId == id }
            bookings.removeAll { $0.staffId == id && $0.kind == .block }
            return try reply(["staff": team])
        case ("GET", "stats", _): return try reply(stats(Int(query("days")) ?? 30))
        default: break
        }
        return Data("{}".utf8)
    }

    /// The same sums as src/lib/stats.ts on the server.
    private func stats(_ length: Int) -> Stats {
        let today = days.calendar.startOfDay(for: Date()), tomorrow = days.add(1, to: today)
        let all = bookings.filter { $0.kind == .booking }
        let first = max(days.add(1 - length, to: today), days.calendar.startOfDay(for: all.map(\.startsAt).min() ?? today))
        let list = all.filter { $0.startsAt >= first && $0.startsAt < tomorrow }
        let kept = list.filter { $0.status != .cancelled }
        let counts = Dictionary(grouping: kept) { days.key($0.startsAt) }.mapValues(\.count)
        var calendar: [Stats.Day] = [], open = 0, day = first
        while day < tomorrow {
            let key = days.key(day), weekday = days.weekday(day)
            calendar.append(.init(date: key, count: counts[key] ?? 0))
            for p in team where p.active && !Closures(timeOff: timeOff).contains(key, staff: p.id) {
                open += (p.hours ?? hours).filter { $0.weekday == weekday }.reduce(0) { $0 + $1.close - $1.open }
            }
            day = days.add(1, to: day)
        }
        let top = { (names: [String]) in Dictionary(grouping: names) { $0 }.map { Stats.Named(name: $0.key, count: $0.value.count) }.sorted { ($0.count, $1.name) > ($1.count, $0.name) } }
        let booked = kept.reduce(0.0) { $0 + $1.endsAt.timeIntervalSince($1.startsAt) / 60 }
        return Stats(
            from: days.key(first), days: calendar, bookings: kept.count, valueCents: kept.filter { $0.status != .no_show }.reduce(0) { $0 + $1.priceCents },
            noShows: kept.filter { $0.status == .no_show }.count, cancelled: list.count - kept.count, occupancy: open == 0 ? nil : min(100, Int((booked / Double(open) * 100).rounded())),
            next7: all.filter { $0.status == .confirmed && $0.startsAt >= tomorrow && $0.startsAt < days.add(8, to: today) }.count,
            services: Array(top(kept.flatMap { $0.serviceName.components(separatedBy: " + ") }).prefix(5)), staff: team.count > 1 ? top(kept.compactMap { b in team.first { $0.id == b.staffId }?.name }) : [])
    }
    private func checkFree(_ start: Date, _ end: Date, _ staff: String, except id: String? = nil) throws {
        if bookings.contains(where: { $0.id != id && $0.staffId == staff && $0.status != .cancelled && $0.startsAt < end && start < $0.endsAt }) { throw APIError(code: "slot_taken") }
    }
    private func same(_ a: Customer, _ b: Customer) -> Bool { a.email.isEmpty && b.email.isEmpty ? a.name.lowercased() == b.name.lowercased() && a.phone == b.phone : a.email == b.email }
    private func mine(_ body: Data?) throws -> [Int] {
        let c = try decode(Customer.self, body)
        return bookings.indices.filter { bookings[$0].kind == .booking && (c.email.isEmpty ? bookings[$0].customerName == c.name && bookings[$0].customerPhone == c.phone : bookings[$0].customerEmail == c.email) }
    }
    private func closures(conflicts: Int = 0) throws -> Data {
        struct R: Encodable { let timeOff: [TimeOff]; let holidays: [String]; let conflicts: Int }
        // The real list comes from the server. Fixed dates are enough here.
        let year = days.calendar.component(.year, from: Date())
        let dates = business.closeHolidays ? [year, year + 1].flatMap { y in ["01-01", "04-25", "05-01", "06-10", "08-15", "10-05", "11-01", "12-01", "12-08", "12-25"].map { "\(y)-\($0)" } } : []
        return try reply(R(timeOff: timeOff.sorted { $0.startsOn < $1.startsOn }, holidays: dates, conflicts: conflicts))
    }

    private static let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .custom { date, encoder in
            var c = encoder.singleValueContainer()
            try c.encode(date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true)))
        }
        return e
    }()
    private func reply(_ value: some Encodable) throws -> Data { try Self.encoder.encode(value) }
    private func decode<T: Decodable>(_ type: T.Type, _ body: Data?) throws -> T {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        do { return try d.decode(type, from: body ?? Data()) } catch { throw APIError(code: "invalid") }
    }
    private func object(_ data: Data?) throws -> [String: Any] { try JSONSerialization.jsonObject(with: data ?? Data("{}".utf8)) as? [String: Any] ?? [:] }
}
