import XCTest

private nonisolated func ask(_ path: String, _ method: String = "GET", _ body: [String: Any]? = nil, token: String? = nil) async throws -> [String: Any] {
    var r = URLRequest(url: URL(string: "http://localhost:3400/api/\(path)")!)
    r.httpMethod = method
    r.setValue("ios", forHTTPHeaderField: "x-client")
    r.setValue("application/json", forHTTPHeaderField: "content-type")
    if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "authorization") }
    if let body { r.httpBody = try JSONSerialization.data(withJSONObject: body) }
    let (data, _) = try await URLSession.shared.data(for: r)
    return try JSONSerialization.jsonObject(with: data) as? [String: Any] ?? [:]
}

/// Needs the website running on localhost:3400. Waits for two real notifications: a new online booking and the notice before a visit.
final class NoticeTests: XCTestCase {
    @MainActor func testNotificationsArrive() async throws {
        continueAfterFailure = false
        let email = "ios-\(UUID().uuidString.lowercased())@example.com", password = "demo-pass-1"
        let zone = "Europe/Lisbon"
        let account = try await ask("auth/signup", "POST", ["email": email, "password": password, "businessName": "Teste Avisos", "area": "barber", "locale": "pt", "timezone": zone])
        let token = try XCTUnwrap(account["token"] as? String)
        let business = try XCTUnwrap(account["business"] as? [String: Any])
        let listed = try await ask("services", token: token)
        let services = try XCTUnwrap(listed["services"] as? [[String: Any]])
        let (slug, service) = (try XCTUnwrap(business["slug"] as? String), try XCTUnwrap(services.first?["id"] as? String))
        let iso = ISO8601DateFormatter()
        let visit = Date().addingTimeInterval(5 * 60 + 75)
        _ = try await ask("bookings", "POST", ["kind": "booking", "serviceId": service, "startsAt": iso.string(from: visit), "name": "Aviso Previsto"], token: token)

        let app = XCUIApplication(), springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launchArguments = ["-skipIntro", "-resetSession", "-lang", "pt", "-appearance", "light"]
        app.launch()
        app.textFields["Email"].tap()
        app.typeText(email)
        app.secureTextFields["Palavra-passe"].tap()
        app.typeText(password)
        app.buttons["submit"].tap()
        XCTAssertTrue(app.staticTexts["dayTitle"].waitForExistence(timeout: 15))
        for _ in 0..<8 {
            guard let later = [app, springboard].map({ $0.buttons["Not Now"] }).first(where: { $0.waitForExistence(timeout: 1) }) else { continue }
            later.tap()
            _ = later.waitForNonExistence(timeout: 5)
            break
        }
        for _ in 0..<3 where !app.navigationBars["Definições"].exists {
            app.buttons["Definições"].firstMatch.tap()
            _ = app.navigationBars["Definições"].waitForExistence(timeout: 3)
        }
        let before = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Antes de cada marcação'")).firstMatch
        for _ in 0..<5 where !before.isHittable { app.swipeUp(velocity: .slow) }
        before.tap()
        app.buttons["5 min"].firstMatch.tap()
        let allow = springboard.buttons["Allow"]
        if allow.waitForExistence(timeout: 5) { allow.tap() }
        let new = app.switches.matching(NSPredicate(format: "label BEGINSWITH 'Novas marcações online'")).firstMatch
        if !new.exists { app.swipeUp() }
        // The choice stays on the device from one run to the next.
        if new.value as? String != "1" { new.switches.firstMatch.tap() }
        XCTAssertEqual(new.value as? String, "1")

        // Another tab than the agenda is on screen, and the booking still has to be noticed.
        var time: String?
        for day in 1...6 where time == nil {
            let f = DateFormatter()
            (f.dateFormat, f.timeZone, f.locale) = ("yyyy-MM-dd", TimeZone(identifier: zone), Locale(identifier: "en_US_POSIX"))
            let slots = try await ask("public/\(slug)/slots?service=\(service)&date=\(f.string(from: Date().addingTimeInterval(Double(day) * 86400)))")
            time = (slots["slots"] as? [String])?.first
        }
        _ = try await ask("public/\(slug)/bookings", "POST", ["serviceId": service, "startsAt": try XCTUnwrap(time), "name": "Cliente Novo", "email": email, "locale": "pt", "consent": true])
        let arrived = springboard.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Cliente Novo'")).firstMatch
        XCTAssertTrue(arrived.waitForExistence(timeout: 45), "a new online booking")

        XCUIDevice.shared.press(.home)
        let expected = springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Aviso Previsto'")).firstMatch
        XCTAssertTrue(expected.waitForExistence(timeout: 110), "the notice before the visit")
        XCTAssertEqual(Date().timeIntervalSince(visit.addingTimeInterval(-300)), 0, accuracy: 8)
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        (picture.name, picture.lifetime) = ("9-notice", .keepAlways)
        add(picture)
        _ = try await ask("account", "DELETE", ["password": password], token: token)
    }
}
