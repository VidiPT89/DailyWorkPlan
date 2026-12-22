import Foundation
@preconcurrency import UserNotifications

/// Notifications made on the device itself. Nothing is sent from the server, so they follow what the app last saw.
enum Notices {
    struct Item: Equatable, Sendable { var id, title, body: String; var at: Date }
    static let choices = [0, 5, 10, 15, 30, 60]

    /// iOS keeps at most 64 waiting for each app.
    static func plan(_ bookings: [Booking], minutes: Int, now: Date, days: DayMath, team: [Staff]) -> [Item] {
        guard minutes > 0 else { return [] }
        return bookings.filter { $0.kind == .booking && $0.status == .confirmed }
            .map { b in
                let person = team.count > 1 ? team.first { $0.id == b.staffId }?.name : nil
                return Item(id: b.id, title: "\(clock(days.minute(b.startsAt))) · \(b.customerName)", body: [b.serviceName, person].compactMap { $0 }.joined(separator: " · "), at: b.startsAt.addingTimeInterval(Double(-minutes) * 60))
            }
            .filter { $0.at > now }.sorted { $0.at < $1.at }.prefix(60).map { $0 }
    }

    /// Booked by clients since the last look. Later weeks that only now came into view do not count.
    static func arrived(_ new: Near, since old: Near?, days: DayMath) -> [Booking] {
        guard let old else { return [] }
        let known = Set(old.bookings.map(\.id))
        return new.bookings.filter { $0.source == "online" && $0.status == .confirmed && !known.contains($0.id) && days.key($0.startsAt) <= old.to }
    }

    static func allowed() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false }

    static func schedule(_ items: [Item]) async {
        guard !Task.isCancelled else { return }
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        for item in items {
            let wait = item.at.timeIntervalSinceNow
            guard wait > 0 else { continue }
            if Task.isCancelled { return }
            try? await center.add(UNNotificationRequest(identifier: item.id, content: content(item.title, item.body), trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
    }
    /// They have names of clients, so none stays behind after logging out.
    static func clearDelivered() { UNUserNotificationCenter.current().removeAllDeliveredNotifications() }
    static func show(_ title: String, _ body: String) async {
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: content(title, body), trigger: nil))
    }
    private static func content(_ title: String, _ body: String) -> UNNotificationContent {
        let c = UNMutableNotificationContent()
        (c.title, c.body, c.sound) = (title, body, .default)
        return c
    }

    /// Without this, iOS hides them while the app is open.
    final class Presenter: NSObject, UNUserNotificationCenterDelegate, Sendable {
        static let shared = Presenter()
        func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
            done([.banner, .list, .sound])
        }
    }
}
