import Observation
import SwiftUI

enum Appearance: String, CaseIterable {
    case system, light, dark
    var scheme: ColorScheme? { self == .light ? .light : self == .dark ? .dark : nil }
}

@MainActor @Observable
final class Store {
    enum Phase: Equatable { case starting, signedOut, ready, failed(String) }

    private(set) var phase: Phase = .starting
    private(set) var business: Business?
    private(set) var services: [Service] = []
    private(set) var hours: [OpenHours] = []
    private(set) var pictures: [Picture] = []
    private(set) var closures = Closures()
    private(set) var team: [Staff] = []
    private(set) var near: Near?
    /// The last request found no connection. What is on screen may be what was saved.
    private(set) var offline = false
    private(set) var savedAt: Date?
    private(set) var noticeMinutes = UserDefaults.standard.integer(forKey: "noticeMinutes")
    private(set) var noticeNew = UserDefaults.standard.bool(forKey: "noticeNew")
    private var planned: [Notices.Item]?
    private var scheduling: Task<Void, Never>?
    /// When everything besides the bookings was last read.
    private var loadedAt: Date?
    /// The session ended by itself. The login screen says so.
    private(set) var expired = false
    private var loading = false
    private var demo: Demo?
    private var token: String?

    var lang: Lang { didSet { UserDefaults.standard.set(lang.rawValue, forKey: "lang") } }
    var appearance: Appearance { didSet { UserDefaults.standard.set(appearance.rawValue, forKey: "appearance") } }

    init() {
        let d = UserDefaults.standard
        lang = Lang(rawValue: d.string(forKey: "lang") ?? "") ?? (Locale.preferredLanguages.first?.hasPrefix("pt") == true ? .pt : .en)
        appearance = Appearance(rawValue: d.string(forKey: "appearance") ?? "") ?? .system
        if ProcessInfo.processInfo.arguments.contains("-resetSession") { Keychain.write(nil) }
        token = Keychain.read()
    }

    func t(_ key: Copy.Key) -> String { Copy.of(key, lang) }
    var days: DayMath { DayMath(business?.timeZone ?? .current) }
    var isDemo: Bool { demo != nil }
    var publicURL: URL? { isDemo ? nil : business.flatMap { API.baseURL?.appending(path: $0.slug) } }

    /// Every request goes through here, so the demo can answer in place of the server.
    func send(_ path: String, _ method: String = "GET", _ body: Data? = nil, type: String = "application/json") async throws -> Data {
        if let demo { return try demo.respond(path, method, body) }
        guard let base = API.baseURL else { throw APIError(code: "network") }
        do {
            let data = try await API(base: base, token: token).send(path, method, body, type: type)
            offline = false
            return data
        } catch let error as APIError where error.code == "network" {
            offline = true
            throw error
        } catch let error as APIError where error.code == "signed_out" {
            forget()
            expired = true
            throw error
        }
    }
    func call<T: Decodable & Sendable>(_ path: String, _ method: String = "GET", _ body: (any Encodable & Sendable)? = nil, as type: T.Type = T.self) async throws -> T {
        let data = try await send(path, method, try body.map { try API.encoder.encode($0) })
        do { return try API.decoder.decode(T.self, from: data) } catch { throw APIError(code: "server") }
    }

    func startDemo() async {
        demo = Demo(lang: lang)
        try? await loadAll()
    }
    func endDemo() { forget() }

    func start() async {
        guard token != nil else { phase = .signedOut; return }
        if let s = Snapshot.read() {
            (business, services, hours, closures, team, near, savedAt) = (s.business, s.services, s.hours, s.closures, s.team, s.near, s.savedAt)
            phase = .ready
        } else { phase = .starting }
        do { try await loadAll() } catch {
            if phase == .starting { phase = .failed((error as? APIError)?.code ?? "network") }
        }
    }

    private func loadAll() async throws {
        loading = true
        defer { loading = false }
        let session = token
        struct B: Decodable, Sendable { let business: Business }
        struct S: Decodable, Sendable { let services: [Service] }
        struct H: Decodable, Sendable { let hours: [OpenHours] }
        async let b: B = call("business")
        async let s: S = call("services")
        async let h: H = call("hours")
        async let p: Pictures = call("images")
        async let c: Closures = call("time-off")
        async let m: Team = call("staff")
        let (nb, ns, nh, np, nc, nm) = try await (b, s, h, p, c, m)
        guard session == token else { return }
        (business, services, hours, pictures, closures, team) = (nb.business, ns.services, nh.hours, np.images, nc, nm.staff)
        (loadedAt, expired) = (Date(), false)
        phase = .ready
    }

    /// The bookings of a week on screen. May include other weeks. Without a connection, answers with what was saved.
    func bookings(from: String, to: String) async throws -> [Booking] {
        struct R: Decodable, Sendable { let bookings: [Booking] }
        do {
            // Services, team and rules may have changed on the website, or the app opened without a connection.
            if !loading, loadedAt.map({ Date().timeIntervalSince($0) > 300 }) ?? true { try await loadAll() }
            let monday = days.monday(of: Date()), session = token
            var window = Near(from: days.key(monday), to: days.key(days.add(20, to: monday)), bookings: [])
            guard window.covers(from, to) else { return try await call("bookings?from=\(from)&to=\(to)", as: R.self).bookings }
            window.bookings = try await call("bookings?from=\(window.from)&to=\(window.to)", as: R.self).bookings
            if session == token { await keep(window) }
            return window.bookings
        } catch let error as APIError where error.code == "network" {
            guard let near, near.covers(from, to) else { throw error }
            return near.bookings
        }
    }

    /// While another tab is on screen, so that new bookings are still noticed.
    func refreshNear() async {
        let monday = days.monday(of: Date())
        _ = try? await bookings(from: days.key(monday), to: days.key(days.add(6, to: monday)))
    }
    /// Pulling down asks for everything again, not only the bookings.
    func forceReload() { loadedAt = nil }

    private func keep(_ window: Near) async {
        let old = near
        near = window
        guard !isDemo, let business else { return }
        savedAt = Date()
        Snapshot(business: business, services: services, hours: hours, closures: closures, team: team, near: window, savedAt: Date()).write()
        planNotices()
        let new = noticeNew ? Notices.arrived(window, since: old, days: days) : []
        if new.count == 1 {
            let style = Date.FormatStyle(locale: lang.locale, calendar: days.calendar, timeZone: days.calendar.timeZone)
            await Notices.show(t(.newOnline), "\(new[0].customerName) · \(new[0].startsAt.formatted(style.weekday(.abbreviated).day().month(.abbreviated).hour().minute()))")
        } else if new.count > 1 { await Notices.show(t(.newOnline), String(format: t(.bookingsMany), new.count)) }
    }

    private func planNotices() {
        let items = Notices.plan(near?.bookings ?? [], minutes: noticeMinutes, now: Date(), days: days, team: team)
        guard items != planned else { return }
        planned = items
        reschedule(items)
    }
    /// One at a time, so that an older list never ends up on top of a newer one.
    private func reschedule(_ items: [Notices.Item]) {
        let previous = scheduling
        previous?.cancel()
        scheduling = Task {
            await previous?.value
            await Notices.schedule(items)
        }
    }

    /// False when the person did not allow notifications.
    func setNotices(minutes: Int, new: Bool) async -> Bool {
        if minutes > noticeMinutes || (new && !noticeNew) { guard await Notices.allowed() else { return false } }
        (noticeMinutes, noticeNew) = (minutes, new)
        UserDefaults.standard.set(minutes, forKey: "noticeMinutes")
        UserDefaults.standard.set(new, forKey: "noticeNew")
        planNotices()
        return true
    }

    struct SignIn: Encodable, Sendable {
        var email, password: String
        var businessName, area, locale, timezone: String?
    }
    func signIn(_ input: SignIn, creating: Bool) async throws {
        struct R: Decodable, Sendable { let token: String }
        let r: R = try await call(creating ? "auth/signup" : "auth/login", "POST", input)
        token = r.token
        Keychain.write(r.token)
        do { try await loadAll() } catch { phase = .failed((error as? APIError)?.code ?? "network") }
    }

    func signOut() async {
        _ = try? await call("auth/logout", "POST", as: Empty.self)
        forget()
    }
    func deleteAccount(password: String) async throws {
        _ = try await call("account", "DELETE", ["password": password], as: Empty.self)
        forget()
    }
    private func forget() {
        if demo == nil {
            Keychain.write(nil)
            Snapshot.delete()
            reschedule([])
            Notices.clearDelivered()
        }
        (token, demo) = (nil, nil)
        (near, savedAt, planned, loadedAt, offline, expired) = (nil, nil, nil, nil, false, false)
        (business, services, hours, pictures, closures, team) = (nil, [], [], [], Closures(), [])
        phase = .signedOut
    }

    /// Only the values that are set are sent.
    struct BusinessPatch: Encodable, Sendable {
        var name, phone, address, contactEmail, locale, timezone, about, accent: String?
        var minNotice, cancelNotice, buffer, maxDays: Int?
        var closeHolidays, reminderDay, reminderHour, rebookEmail: Bool?
    }
    func save(_ patch: BusinessPatch) async throws {
        struct R: Decodable, Sendable { let business: Business }
        let r: R = try await call("business", "PATCH", patch)
        business = r.business
        if patch.closeHolidays != nil || patch.timezone != nil { closures = try await call("time-off") }
    }

    private struct Pictures: Decodable, Sendable { let images: [Picture] }
    func upload(_ data: Data, type: String, as kind: Picture.Kind) async throws {
        let reply = try await send("images?kind=\(kind.rawValue)", "POST", data, type: type)
        pictures = try API.decoder.decode(Pictures.self, from: reply).images
    }
    func removePicture(_ id: String) async throws {
        let r: Pictures = try await call("images/\(id)", "DELETE")
        pictures = r.images
    }
    func order(_ ids: [String]) async throws {
        let r: Pictures = try await call("images/order", "PUT", ids)
        pictures = r.images
    }
    func pictureData(_ id: String) async -> Data? {
        if let demo { return demo.files[id] }
        guard let url = API.baseURL?.appending(path: "api/images/\(id)") else { return nil }
        return try? await URLSession.shared.data(from: url).0
    }

    /// Returns how many bookings already exist on those days.
    func addTimeOff(from: String, to: String, note: String, staff: String? = nil) async throws -> Int {
        struct R: Decodable, Sendable { let timeOff: [TimeOff]; let holidays: [String]; let conflicts: Int }
        let r: R = try await call("time-off", "POST", ["startsOn": from, "endsOn": to, "note": note, "staffId": staff ?? ""])
        closures = Closures(timeOff: r.timeOff, holidays: r.holidays)
        return r.conflicts
    }
    func removeTimeOff(_ id: String) async throws { closures = try await call("time-off/\(id)", "DELETE") }

    func findCustomers(_ query: String) async throws -> Customers { try await call("customers", "POST", ["query": query]) }
    func importCustomers(_ clients: [Customer]) async throws -> Int {
        struct Added: Decodable, Sendable { let added: Int }
        return try await call("customers/import", "POST", ["clients": clients], as: Added.self).added
    }
    func detail(_ c: Customer) async throws -> CustomerDetail { try await call("customers/detail", "POST", c) }
    func saveNote(_ note: String, for c: Customer) async throws {
        _ = try await call("customers/note", "PUT", ["name": c.name, "email": c.email, "phone": c.phone, "note": note], as: Empty.self)
    }
    func stats(days: Int) async throws -> Stats { try await call("stats?days=\(days)") }

    private struct Team: Decodable, Sendable { let staff: [Staff] }
    struct StaffInput: Encodable, Sendable {
        var name: String
        var active: Bool
        var skips: [String]
        var hours: [OpenHours]?
        private enum Keys: CodingKey { case name, active, skips, hours }
        /// The server wants to be told, with null, that this person follows the business.
        func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: Keys.self)
            try c.encode(name, forKey: .name)
            try c.encode(active, forKey: .active)
            try c.encode(skips, forKey: .skips)
            try c.encode(hours, forKey: .hours)
        }
    }
    func save(_ input: StaffInput, id: String?) async throws {
        let r: Team = try await call(id.map { "staff/\($0)" } ?? "staff", id == nil ? "POST" : "PUT", input)
        team = r.staff
    }
    func removeStaff(_ id: String) async throws {
        let r: Team = try await call("staff/\(id)", "DELETE")
        team = r.staff
        closures.timeOff.removeAll { $0.staffId == id }
    }
    func export(_ c: Customer) async throws -> Data {
        let data = try await send("customers/export", "POST", try API.encoder.encode(c))
        return try JSONSerialization.data(withJSONObject: JSONSerialization.jsonObject(with: data), options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes])
    }
    func erase(_ c: Customer) async throws { _ = try await call("customers/erase", "POST", c, as: Empty.self) }

    struct ServiceInput: Encodable, Sendable { var name: String; var durationMinutes, priceCents: Int; var active: Bool }
    func save(_ input: ServiceInput, id: String?) async throws {
        struct R: Decodable, Sendable { let service: Service }
        let r: R = try await call(id.map { "services/\($0)" } ?? "services", id == nil ? "POST" : "PUT", input)
        if let i = services.firstIndex(where: { $0.id == r.service.id }) { services[i] = r.service } else { services.append(r.service) }
    }
    func removeService(_ id: String) async throws {
        _ = try await call("services/\(id)", "DELETE", as: Empty.self)
        services.removeAll { $0.id == id }
    }
    func save(_ new: [OpenHours]) async throws {
        struct R: Decodable, Sendable { let hours: [OpenHours] }
        let r: R = try await call("hours", "PUT", new)
        hours = r.hours
    }
}
