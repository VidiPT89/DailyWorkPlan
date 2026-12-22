import Foundation

/// The bookings of this week and the next two. Kept on the device and used for the notices.
struct Near: Codable, Equatable, Sendable {
    var from, to: String
    var bookings: [Booking]
    func covers(_ from: String, _ to: String) -> Bool { self.from <= from && to <= self.to }
}

/// What stays on the device, so that the agenda opens without a connection. Deleted on log out.
struct Snapshot: Codable, Equatable, Sendable {
    var business: Business
    var services: [Service]
    var hours: [OpenHours]
    var closures: Closures
    var team: [Staff]
    var near: Near?
    var savedAt: Date

    static let file = URL.applicationSupportDirectory.appending(path: "agenda.json")

    static func read(_ file: URL = file) -> Snapshot? { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(Snapshot.self, from: $0) } }

    /// It has names and phone numbers: unreadable while the device is locked, and left out of backups.
    func write(_ file: URL = file) {
        guard let data = try? JSONEncoder().encode(self) else { return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        guard (try? data.write(to: file, options: [.atomic, .completeFileProtection])) != nil else { return }
        var url = file, values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? url.setResourceValues(values)
    }
    static func delete(_ file: URL = file) { try? FileManager.default.removeItem(at: file) }
}
