import Foundation
import ImageIO
import Testing
import UIKit
@testable import DailyWorkPlan

private let lisbon = DayMath(TimeZone(identifier: "Europe/Lisbon")!)
private func utc(_ s: String) -> Date { try! Date(s, strategy: .iso8601) }

@Test func wallClockFollowsTheBusinessTimeZone() {
    #expect(lisbon.at(540, on: utc("2027-01-11T12:00:00Z")) == utc("2027-01-11T09:00:00Z"))
    #expect(lisbon.at(540, on: utc("2027-07-12T12:00:00Z")) == utc("2027-07-12T08:00:00Z"))
    #expect(lisbon.key(utc("2027-07-11T23:30:00Z")) == "2027-07-12")
    #expect(lisbon.weekday(utc("2027-01-10T12:00:00Z")) == 0)
}

@Test func bookingsThatCrossMidnightAreCutToTheDay() {
    let b = Booking(id: "1", kind: .block, serviceName: "", priceCents: 0, customerName: "", customerEmail: "", customerPhone: "", note: "",
                    startsAt: utc("2027-01-10T22:00:00Z"), endsAt: utc("2027-01-11T10:00:00Z"), status: .confirmed, source: "manual")
    #expect(lisbon.span(b, on: utc("2027-01-10T12:00:00Z")) == 1320...1440)
    #expect(lisbon.span(b, on: utc("2027-01-11T12:00:00Z")) == 0...600)
}

@Test func decodesWhatTheServerSends() throws {
    let json = #"{"id":"a","kind":"booking","serviceName":"Corte","priceCents":1200,"customerName":"Ana","customerEmail":"","customerPhone":"","note":"","startsAt":"2027-01-11T09:00:00.000Z","endsAt":"2027-01-11T09:30:00.000Z","status":"no_show","source":"online"}"#
    let b = try API.decoder.decode(Booking.self, from: Data(json.utf8))
    #expect(b.startsAt == utc("2027-01-11T09:00:00Z"))
    #expect(b.status == .no_show)
}

@Test func overlappingHoursAreRefused() {
    #expect(hoursAreValid([.init(weekday: 1, open: 540, close: 780), .init(weekday: 1, open: 780, close: 1440), .init(weekday: 2, open: 540, close: 600)]))
    #expect(!hoursAreValid([.init(weekday: 1, open: 540, close: 780), .init(weekday: 1, open: 700, close: 900)]))
    #expect(!hoursAreValid([.init(weekday: 1, open: 600, close: 600)]))
}

@Test func everyTextExistsInBothLanguages() {
    for key in Copy.Key.allCases {
        #expect(Copy.table[key] != nil, "\(key.rawValue)")
        #expect(!Copy.of(key, .pt).isEmpty && !Copy.of(key, .en).isEmpty)
    }
}

@Test func daysOffIncludeTheFirstAndTheLastDay() {
    let c = Closures(timeOff: [TimeOff(id: "1", startsOn: "2027-08-02", endsOn: "2027-08-04", note: "")], holidays: ["2027-12-25"])
    #expect(["2027-08-01", "2027-08-02", "2027-08-04", "2027-08-05", "2027-12-25"].map { c.contains($0) } == [false, true, true, false, true])
    let one = Closures(timeOff: [TimeOff(id: "1", startsOn: "2027-08-02", endsOn: "2027-08-02", note: "", staffId: "a")])
    #expect(one.contains("2027-08-02", staff: "a") && !one.contains("2027-08-02", staff: "b") && !one.contains("2027-08-02"))
    #expect(lisbon.key(lisbon.date("2027-03-28")) == "2027-03-28")
}

@Test func photosAreMadeSmallerAndLoseTheirLocation() async throws {
    let image = UIGraphicsImageRenderer(size: CGSize(width: 3000, height: 1500), format: { let f = UIGraphicsImageRendererFormat(); f.scale = 1; return f }()).image { $0.fill(CGRect(x: 0, y: 0, width: 3000, height: 1500)) }
    let raw = NSMutableData()
    let out = CGImageDestinationCreateWithData(raw, "public.heic" as CFString, 1, nil)!
    CGImageDestinationAddImage(out, image.cgImage!, [kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 38.7]] as CFDictionary)
    #expect(CGImageDestinationFinalize(out))
    let ready = try #require(await preparePicture(raw as Data, png: false))
    let source = CGImageSourceCreateWithData(ready as CFData, nil)!
    let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as! [CFString: Any]
    #expect(CGImageSourceGetType(source) as String? == "public.jpeg")
    #expect(info[kCGImagePropertyPixelWidth] as? Int == 2400)
    #expect(info[kCGImagePropertyGPSDictionary] == nil)
    #expect(await preparePicture(Data("not a photo".utf8), png: false) == nil)
}

@MainActor @Test func theDemoAnswersLikeTheServer() async throws {
    let store = Store()
    await store.startDemo()
    #expect(store.phase == .ready && store.isDemo && store.publicURL == nil)
    struct R: Decodable, Sendable { let bookings: [Booking] }
    let today = store.days.key(Date())
    let before: R = try await store.call("bookings?from=\(today)")
    #expect(before.bookings.count == 10)
    let first = before.bookings.filter { $0.staffId == "p1" }
    await #expect(throws: APIError(code: "slot_taken")) {
        _ = try await store.call("bookings/\(first[0].id)", "PATCH", ["startsAt": first[1].startsAt], as: Empty.self)
    }
    try await store.save(.init(accent: "blue", buffer: 15, closeHolidays: true))
    #expect(store.business?.accent == "blue" && store.business?.buffer == 15 && store.business?.maxDays == 90 && !store.closures.holidays.isEmpty)
    #expect(try await store.addTimeOff(from: store.days.key(store.days.add(1, to: Date())), to: store.days.key(store.days.add(2, to: Date())), note: "") == 13)
    try await store.upload(Data([1]), type: "image/jpeg", as: .cover)
    try await store.upload(Data([2]), type: "image/jpeg", as: .cover)
    #expect(store.pictures.count == 1)
    let marta = try #require(try await store.findCustomers("marta").customers.first)
    #expect(!(try await store.export(marta)).isEmpty)
    try await store.saveNote("Prefere a Rita", for: marta)
    let detail = try await store.detail(marta)
    #expect(detail.note == "Prefere a Rita" && detail.bookings.count == marta.bookings)
    await #expect(throws: APIError(code: "staff_has_bookings")) { try await store.removeStaff("p2") }
    try await store.save(.init(name: "Tó", active: true, skips: [], hours: nil), id: nil)
    try await store.removeStaff(#require(store.team.last).id)
    #expect(store.team.map(\.name) == ["Zé", "Rita"])
    let stats = try await store.stats(days: 30)
    #expect(stats.days.count == 30 && stats.days.reduce(0) { $0 + $1.count } == stats.bookings && stats.staff.reduce(0) { $0 + $1.count } == stats.bookings)
    await #expect(throws: APIError(code: "has_upcoming")) { try await store.erase(marta) }
    store.endDemo()
    #expect(store.phase == .signedOut && !store.isDemo && store.business == nil)
}

private func booking(_ id: String, _ start: String, source: String = "online", status: BookingStatus = .confirmed, kind: BookingKind = .booking) -> Booking {
    Booking(id: id, kind: kind, serviceName: "Corte", priceCents: 0, customerName: "Ana", customerEmail: "", customerPhone: "", note: "", startsAt: utc(start), endsAt: utc(start).addingTimeInterval(1800), status: status, source: source, staffId: "p")
}

@Test func noticesComeBeforeTheBookingsStillToHappen() {
    let list = [booking("later", "2027-01-12T10:00:00Z"), booking("soon", "2027-01-11T10:00:00Z"), booking("past", "2027-01-11T09:05:00Z"), booking("done", "2027-01-11T11:00:00Z", status: .done), booking("block", "2027-01-11T11:00:00Z", kind: .block)]
    let team = [Staff(id: "p", name: "Zé", active: true, skips: []), Staff(id: "q", name: "Rita", active: true, skips: [])]
    let plan = Notices.plan(list, minutes: 15, now: utc("2027-01-11T09:00:00Z"), days: lisbon, team: team)
    #expect(plan.map(\.id) == ["soon", "later"])
    #expect(plan[0] == .init(id: "soon", title: "10:00 · Ana", body: "Corte · Zé", at: utc("2027-01-11T09:45:00Z")))
    #expect(Notices.plan(list, minutes: 0, now: utc("2027-01-11T09:00:00Z"), days: lisbon, team: team).isEmpty)
    #expect(Notices.plan((0..<90).map { booking("\($0)", "2027-02-11T10:00:00Z") }, minutes: 5, now: utc("2027-01-11T09:00:00Z"), days: lisbon, team: team).count == 60)
}

@Test func onlyBookingsMadeByClientsCountAsNew() {
    let old = Near(from: "2027-01-04", to: "2027-01-24", bookings: [booking("a", "2027-01-11T10:00:00Z")])
    let new = Near(from: "2027-01-11", to: "2027-01-31", bookings: [booking("a", "2027-01-11T10:00:00Z"), booking("b", "2027-01-12T10:00:00Z"), booking("mine", "2027-01-12T12:00:00Z", source: "manual"), booking("week", "2027-01-26T10:00:00Z")])
    #expect(Notices.arrived(new, since: old, days: lisbon).map(\.id) == ["b"])
    #expect(Notices.arrived(new, since: nil, days: lisbon).isEmpty)
}

@Test func theAgendaIsKeptOnTheDevice() throws {
    let file = URL.temporaryDirectory.appending(path: "\(UUID().uuidString)/agenda.json")
    let business = Business(name: "Teste", slug: "t", area: "barber", timezone: "Europe/Lisbon", locale: "pt", phone: "", address: "", contactEmail: "", about: "", accent: "green", minNotice: 0, cancelNotice: 0, buffer: 0, maxDays: 90, closeHolidays: false, reminderDay: true, reminderHour: false, rebookEmail: true)
    let s = Snapshot(business: business, services: [], hours: [], closures: Closures(), team: [], near: Near(from: "2027-01-11", to: "2027-01-31", bookings: [booking("a", "2027-01-11T10:00:00Z")]), savedAt: utc("2027-01-11T10:00:00Z"))
    s.write(file)
    #expect(Snapshot.read(file) == s)
    #expect(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
    Snapshot.delete(file)
    #expect(Snapshot.read(file) == nil)
}

@Test func longPeriodsAreGroupedBackFromToday() {
    let days = (0..<10).map { Stats.Day(date: "2027-01-\($0 + 10)", count: $0) }
    #expect(groups(days, of: 7) == [DayGroup(from: "2027-01-10", to: "2027-01-12", count: 3), DayGroup(from: "2027-01-13", to: "2027-01-19", count: 42)])
    #expect(groups(days, of: 1).count == 10)
}

@Test func aPersonWithoutOwnHoursIsSentWithNull() throws {
    let json = String(decoding: try API.encoder.encode(Store.StaffInput(name: "Ana", active: true, skips: [], hours: nil)), as: UTF8.self)
    #expect(json.contains(#""hours":null"#))
}

@Test func theQRCodeOpensThePage() throws {
    let image = try #require(qrCode("https://example.com/teste")?.cgImage)
    let found = CIDetector(ofType: CIDetectorTypeQRCode, context: nil, options: nil)?.features(in: CIImage(cgImage: image)).first as? CIQRCodeFeature
    #expect(found?.messageString == "https://example.com/teste")
}

@Test func whatsappOnlyWhenTheCountryIsKnown() {
    #expect(whatsapp("912 345 678", timeZone: "Europe/Lisbon")?.absoluteString == "https://wa.me/351912345678")
    #expect(whatsapp("+44 7700 900123", timeZone: "Europe/Lisbon", text: "Olá & até já")?.absoluteString == "https://wa.me/447700900123?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1")
    #expect(whatsapp("0034 600 123 456", timeZone: "Europe/Lisbon")?.absoluteString == "https://wa.me/34600123456")
    #expect(whatsapp("214 000 000", timeZone: "Europe/Lisbon") == nil)
    #expect(whatsapp("912345678", timeZone: "Europe/London") == nil)
}
