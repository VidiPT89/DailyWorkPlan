import Foundation

struct Business: Codable, Equatable, Sendable {
    var name, slug, area, timezone, locale, phone, address, contactEmail, about, accent: String
    /// Rules for online bookings, in minutes and days.
    var minNotice, cancelNotice, buffer, maxDays: Int
    var closeHolidays, reminderDay, reminderHour, rebookEmail: Bool
    var timeZone: TimeZone { TimeZone(identifier: timezone) ?? .current }
}

struct Service: Codable, Identifiable, Equatable, Hashable, Sendable {
    var id, name: String
    var durationMinutes, priceCents: Int
    var active: Bool
}

struct OpenHours: Codable, Equatable, Hashable, Sendable {
    /// 0 is Sunday. Times are minutes after midnight; closing at 1440 means midnight.
    var weekday, open, close: Int
}

struct Picture: Codable, Identifiable, Equatable, Sendable {
    enum Kind: String, Codable, Sendable { case cover, logo, gallery }
    var id: String
    var kind: Kind
}

/// Days are written as 2027-08-02, in the business time zone.
/// Without a person, the whole business is closed.
struct TimeOff: Codable, Identifiable, Equatable, Sendable {
    var id, startsOn, endsOn, note: String
    var staffId: String?
}

struct Closures: Codable, Equatable, Sendable {
    var timeOff: [TimeOff] = []
    var holidays: [String] = []
    /// For one person or, without one, for the whole business.
    func contains(_ day: String, staff: String? = nil) -> Bool {
        holidays.contains(day) || timeOff.contains { ($0.staffId == nil || $0.staffId == staff) && $0.startsOn <= day && day <= $0.endsOn }
    }
}

struct Customers: Codable, Sendable {
    var customers: [Customer]
    /// There are more than the ones listed here.
    var more: Bool
}

struct Customer: Codable, Equatable, Hashable, Sendable {
    var name, email, phone: String
    var bookings: Int
}

/// `skips` are the services this person does not do. Without own hours, the ones of the business apply.
struct Staff: Codable, Identifiable, Equatable, Hashable, Sendable {
    var id, name: String
    var active: Bool
    var skips: [String]
    var hours: [OpenHours]?
}

struct CustomerDetail: Codable, Sendable {
    var bookings: [Booking]
    var note: String
}

struct Stats: Codable, Equatable, Sendable {
    struct Day: Codable, Equatable, Sendable { var date: String; var count: Int }
    struct Named: Codable, Equatable, Sendable { var name: String; var count: Int }
    var from: String
    var days: [Day]
    var bookings, valueCents, noShows, cancelled: Int
    var occupancy: Int?
    var next7: Int
    var services, staff: [Named]
}

/// Same values as the website.
enum Rules {
    static let notice = [0, 60, 120, 240, 720, 1440, 2880]
    static let buffer = [0, 5, 10, 15, 20, 30, 45, 60]
    static let maxDays = [14, 30, 60, 90, 180]
    /// In one booking.
    static let maxServices = 6
    static let holidayZones = ["Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Azores"]
    static let colours: [(id: String, hex: UInt32)] = [
        ("petrol", 0x17566B), ("green", 0x0B6B5A), ("blue", 0x1A5FA8), ("navy", 0x2B3F73), ("plum", 0x7A3069), ("rose", 0xA83256), ("brick", 0x9C3F22), ("ochre", 0x7D5A10), ("ink", 0x2F3437),
    ]
}
func span(_ minutes: Int) -> String { minutes < 60 || minutes % 60 != 0 ? "\(minutes) min" : "\(minutes / 60) h" }

enum BookingStatus: String, Codable, Sendable { case confirmed, done, no_show, cancelled }
enum BookingKind: String, Codable, Sendable { case booking, block }

struct Booking: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var kind: BookingKind
    var serviceName: String
    var priceCents: Int
    var customerName, customerEmail, customerPhone, note: String
    var startsAt, endsAt: Date
    var status: BookingStatus
    var source: String
    var staffId: String?
    /// The same in all the bookings that were made together to repeat.
    var seriesId: String?
}

struct Repeat: Codable, Sendable { var weeks: Int; var times: Int }
/// The answer to a new booking, with the days that were left out of a series.
struct Made: Decodable, Sendable { var skipped: [String] }

/// Same templates as the website. The server fills in the services.
enum Area: String, CaseIterable, Identifiable {
    case barber, beauty, tutoring, studio, other
    var id: String { rawValue }
}

/// Calendar days in the business time zone, whatever the phone is set to.
struct DayMath {
    let calendar: Calendar
    init(_ timeZone: TimeZone) {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = timeZone
        calendar = c
    }
    func key(_ date: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    func date(_ key: String) -> Date {
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return Date() }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2], hour: 12))!
    }
    func minute(_ date: Date) -> Int {
        let c = calendar.dateComponents([.hour, .minute], from: date)
        return c.hour! * 60 + c.minute!
    }
    func weekday(_ date: Date) -> Int { calendar.component(.weekday, from: date) - 1 }
    func add(_ days: Int, to date: Date) -> Date { calendar.date(byAdding: .day, value: days, to: date)! }
    /// Wall-clock time on that day, correct on days when the clock changes.
    func at(_ minute: Int, on day: Date) -> Date {
        if minute >= 1440 { return calendar.startOfDay(for: add(1, to: day)) }
        return calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0, of: day)!
    }
    func monday(of date: Date) -> Date { add(-((weekday(date) + 6) % 7), to: date) }
    /// Minutes of the day covered by a booking that may start or end on another day.
    func span(_ booking: Booking, on day: Date) -> ClosedRange<Int> {
        let start = calendar.startOfDay(for: day)
        let end = calendar.startOfDay(for: add(1, to: day))
        let from = booking.startsAt <= start ? 0 : minute(booking.startsAt)
        let to = booking.endsAt >= end ? 1440 : minute(booking.endsAt)
        return from...max(from, to)
    }
}

/// Opens a chat with the message already written. Nil when the country of the number is not known. The website does the same.
func whatsapp(_ phone: String, timeZone: String, text: String = "") -> URL? {
    let digits = phone.filter { ("0"..."9").contains($0) }
    let portugal = Rules.holidayZones.contains(timeZone) && digits.count == 9 && digits.hasPrefix("9")
    let number = phone.trimmingCharacters(in: .whitespaces).hasPrefix("+") ? digits : digits.hasPrefix("00") ? String(digits.dropFirst(2)) : portugal ? "351" + digits : ""
    guard (8...15).contains(number.count), var url = URLComponents(string: "https://wa.me/\(number)") else { return nil }
    if !text.isEmpty { url.queryItems = [URLQueryItem(name: "text", value: text)] }
    return url.url
}

/// Written in the language of the clients, whatever the owner is using.
func reminderText(_ b: Booking, business: Business, days: DayMath) -> String {
    let lang = Lang(rawValue: business.locale) ?? .en
    let day = b.startsAt.formatted(Date.FormatStyle(locale: lang.locale, calendar: days.calendar, timeZone: days.calendar.timeZone).weekday(.wide).day().month(.wide))
    let time = clock(days.minute(b.startsAt))
    return lang == .pt
        ? "Olá \(b.customerName), lembramos a sua marcação: \(b.serviceName), \(day), às \(time). Se não puder vir, avise-nos, por favor. \(business.name)"
        : "Hi \(b.customerName), this is a reminder of your booking: \(b.serviceName), \(day), at \(time). If you cannot come, please let us know. \(business.name)"
}

func clock(_ minute: Int) -> String { String(format: "%02d:%02d", minute / 60 % 24, minute % 60) }

func hoursAreValid(_ hours: [OpenHours]) -> Bool {
    hours.indices.allSatisfy { i in
        hours[i].open < hours[i].close && hours.indices.allSatisfy { j in
            i == j || hours[i].weekday != hours[j].weekday || hours[i].close <= hours[j].open || hours[j].close <= hours[i].open
        }
    }
}
