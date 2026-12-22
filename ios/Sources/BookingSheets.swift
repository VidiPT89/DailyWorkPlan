import SwiftUI

struct AddSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let kind: BookingKind
    let onSaved: (Date) -> Void
    @State private var start: Date
    @State private var end: Date
    @State private var chosen: [Service]
    @State private var staffID: String
    @State private var name = ""
    @State private var phone = ""
    @State private var email = ""
    @State private var note = ""
    @State private var weeks = 0
    @State private var times = 8
    @State private var known: [Customer] = []
    /// The name filled in by a suggestion, which needs no more suggestions.
    @State private var picked = ""
    @State private var skipped: [String] = []
    @State private var action = Action()

    init(kind: BookingKind, start: Date, staff: String, services: [Service], onSaved: @escaping (Date) -> Void) {
        self.kind = kind
        self.onSaved = onSaved
        _staffID = State(initialValue: staff)
        _start = State(initialValue: start)
        _end = State(initialValue: start.addingTimeInterval(3600))
        _chosen = State(initialValue: services.count == 1 ? services : [])
    }

    private var valid: Bool { kind == .block ? end > start : !name.trimmingCharacters(in: .whitespaces).isEmpty && !chosen.isEmpty }
    private var total: String {
        guard chosen.count > 1 else { return store.services.count > 1 ? store.t(.several) : "" }
        let cents = chosen.reduce(0) { $0 + $1.priceCents }
        return [String(format: store.t(.servicesMany), chosen.count), "\(chosen.reduce(0) { $0 + $1.durationMinutes }) \(store.t(.minutes))", cents > 0 ? money(cents, store.lang) : ""].filter { !$0.isEmpty }.joined(separator: " · ")
    }
    private func hint(_ key: Copy.Key) -> String { "\(store.t(key)) (\(store.t(.optional)))" }

    var body: some View {
        NavigationStack {
            Form {
                // At the top, where the keyboard cannot hide it.
                ErrorRow(code: action.error)
                if kind == .booking {
                    Section {
                        TextField(store.t(store.business?.area == "tutoring" ? .student : .client), text: $name).textContentType(.name).autocorrectionDisabled().accessibilityIdentifier("customer")
                        ForEach(known, id: \.self) { c in
                            Button {
                                (picked, name, phone, email, known) = (c.name, c.name, c.phone, c.email, [])
                            } label: {
                                LabeledContent(c.name, value: c.phone.isEmpty ? c.email : c.phone).lineLimit(1)
                            }
                            .accessibilityIdentifier("known")
                        }
                    }
                    Section {
                        ForEach(store.services) { s in
                            let on = chosen.contains(s)
                            Button { if on { chosen.removeAll { $0 == s } } else { chosen.append(s) } } label: {
                                HStack {
                                    VStack(alignment: .leading) {
                                        Text(s.name)
                                        Text("\(s.durationMinutes) \(store.t(.minutes))").font(.footnote).foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                    Image(systemName: on ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(on ? Color.accentColor : .secondary)
                                }
                                .contentShape(.rect)
                            }
                            .buttonStyle(.plain).disabled(!on && chosen.count >= Rules.maxServices).accessibilityElement(children: .combine).accessibilityAddTraits(on ? .isSelected : [])
                        }
                    } header: { Text(store.t(.services)) } footer: { Text(total) }
                }
                Section {
                    PersonPicker(selection: $staffID)
                    DatePicker(store.t(.time), selection: $start)
                    if kind == .block { DatePicker(store.t(.until), selection: $end, in: start...) }
                    Picker(store.t(.repeat), selection: $weeks) {
                        Text(store.t(.repeatNo)).tag(0)
                        Text(store.t(.repeat1)).tag(1)
                        Text(store.t(.repeat2)).tag(2)
                        Text(store.t(.repeat4)).tag(4)
                    }
                    if weeks > 0 { Stepper(String(format: store.t(.repeatTimes), times), value: $times, in: 2...26) }
                }
                Section {
                    if kind == .booking {
                        TextField(hint(.phone), text: $phone).keyboardType(.phonePad)
                        TextField(hint(.email), text: $email).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    }
                    TextField(hint(.note), text: $note, axis: .vertical)
                }
            }
            .navigationTitle(store.t(kind == .block ? .blockTime : .newBooking)).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(store.t(.cancel)) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(store.t(.add), action: save).disabled(!valid || action.busy).accessibilityIdentifier("confirmAdd") }
            }
        }
        .task(id: name) {
            let query = name.trimmingCharacters(in: .whitespaces)
            guard kind == .booking, query.count > 1, name != picked else { return known = [] }
            try? await Task.sleep(for: .milliseconds(250))
            // Only a help: without it, the name can still be written.
            guard !Task.isCancelled, let found = try? await store.findCustomers(query), !Task.isCancelled else { return }
            known = Array(found.customers.prefix(4))
        }
        .alert(store.t(.repeat), isPresented: Binding { !skipped.isEmpty } set: { if !$0 { skipped = [] } }) {
            Button(store.t(.close)) { finish() }
        } message: { Text(([store.t(.repeatDone)] + skipped.map(dayName)).joined(separator: "\n")) }
        .interactiveDismissDisabled(action.busy)
        .onChange(of: start) { old, new in if kind == .block { end = new.addingTimeInterval(max(end.timeIntervalSince(old), 900)) } }
    }

    private struct Input: Encodable, Sendable {
        var kind: BookingKind
        var startsAt: Date
        var endsAt: Date?
        var staffId, name, email, phone: String?
        var serviceIds: [String]?
        var note: String
        var `repeat`: Repeat?
    }
    private func dayName(_ key: String) -> String {
        let math = store.days
        return math.date(key).formatted(Date.FormatStyle(locale: store.lang.locale, calendar: math.calendar, timeZone: math.calendar.timeZone).weekday(.wide).day().month(.wide)).capitalizedFirst
    }
    private func finish() {
        onSaved(start)
        dismiss()
    }
    private func save() {
        // Pickers keep hidden seconds. The server and the web work in whole minutes.
        let whole = { (d: Date) in Date(timeIntervalSince1970: (d.timeIntervalSince1970 / 60).rounded(.down) * 60) }
        let again = weeks > 0 ? Repeat(weeks: weeks, times: times) : nil
        let input = kind == .block
            ? Input(kind: .block, startsAt: whole(start), endsAt: whole(end), staffId: staffID, note: note, repeat: again)
            : Input(kind: .booking, startsAt: whole(start), staffId: staffID, name: name, email: email.trimmingCharacters(in: .whitespaces), phone: phone, serviceIds: chosen.map(\.id), note: note, repeat: again)
        action.run {
            skipped = try await store.call("bookings", "POST", input, as: Made.self).skipped
            if skipped.isEmpty { finish() }
        }
    }
}

/// Only for businesses with more than one person.
struct PersonPicker: View {
    @Environment(Store.self) private var store
    @Binding var selection: String
    var body: some View {
        if store.team.count > 1 {
            Picker(store.t(.person), selection: $selection) { ForEach(store.team) { Text($0.name).tag($0.id) } }
        }
    }
}

struct BookingPatch: Encodable, Sendable { var status: BookingStatus?; var startsAt: Date?; var staffId: String?; var following: Bool? }

struct BookingSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let booking: Booking
    let onSaved: (Date?) -> Void
    @State private var moving = false
    @State private var cancelling = false
    @State private var newStart: Date
    @State private var newStaff: String
    @State private var action = Action()

    init(booking: Booking, onSaved: @escaping (Date?) -> Void) {
        self.booking = booking
        self.onSaved = onSaved
        _newStart = State(initialValue: booking.startsAt)
        _newStaff = State(initialValue: booking.staffId ?? "")
    }

    var body: some View {
        let math = store.days
        let style = Date.FormatStyle(locale: store.lang.locale, calendar: math.calendar, timeZone: math.calendar.timeZone)
        NavigationStack {
            Form {
                Section {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(booking.startsAt.formatted(style.weekday(.wide).day().month(.wide)).capitalizedFirst).font(.headline)
                        Text("\(clock(math.minute(booking.startsAt)))–\(clock(math.minute(booking.endsAt)))").font(.title2.bold()).monospacedDigit()
                    }
                    if store.team.count > 1 { LabeledContent(store.t(.person), value: store.team.first { $0.id == booking.staffId }?.name ?? store.t(.leftTeam)) }
                    if booking.kind == .booking {
                        LabeledContent(booking.serviceName, value: booking.priceCents > 0 ? money(booking.priceCents, store.lang) : "")
                        Text("\(store.t(Copy.Key(rawValue: booking.status.rawValue)!)) · \(store.t(booking.source == "online" ? .online : .manual))\(booking.seriesId == nil ? "" : " · " + store.t(.repeats))").foregroundStyle(.secondary)
                        if let url = URL(string: "tel:" + booking.customerPhone.filter { $0.isNumber || $0 == "+" }), !booking.customerPhone.isEmpty { Link(booking.customerPhone, destination: url) }
                        if !booking.customerEmail.isEmpty, let url = URL(string: "mailto:" + booking.customerEmail) { Link(booking.customerEmail, destination: url) }
                        if !booking.note.isEmpty { Text(booking.note) }
                    }
                }
                ErrorRow(code: action.error)
                Section {
                    if booking.kind == .block {
                        Button(store.t(.unblock), role: .destructive) { if booking.seriesId == nil { save(BookingPatch(status: .cancelled)) } else { cancelling = true } }
                    } else if moving {
                        DatePicker(store.t(.time), selection: $newStart)
                        PersonPicker(selection: $newStaff)
                        Button(store.t(.save)) { save(BookingPatch(startsAt: newStart, staffId: newStaff.isEmpty ? nil : newStaff), day: newStart) }
                    } else if booking.status == .confirmed {
                        Button(store.t(.markDone)) { save(BookingPatch(status: .done)) }
                        Button(store.t(.move)) {
                            if newStaff.isEmpty { newStaff = store.team.first?.id ?? "" }
                            moving = true
                        }
                        if booking.startsAt > Date(), let business = store.business, let url = whatsapp(booking.customerPhone, timeZone: business.timezone, text: reminderText(booking, business: business, days: math)) {
                            Link(store.t(.whatsappReminder), destination: url)
                        }
                        Button(store.t(.noShow)) { save(BookingPatch(status: .no_show)) }
                    } else {
                        Button(store.t(.reopen)) { save(BookingPatch(status: .confirmed)) }
                    }
                } footer: {
                    if moving, !booking.customerEmail.isEmpty, newStart != booking.startsAt { Text(store.t(.moveEmails)) }
                }
                .disabled(action.busy)
                if booking.kind == .booking {
                    Section { Button(store.t(.cancelBooking), role: .destructive) { cancelling = true }.disabled(action.busy) }
                }
            }
            .navigationTitle(booking.kind == .block ? (booking.note.isEmpty ? store.t(.blocked) : booking.note) : booking.customerName.isEmpty ? store.t(.erased) : booking.customerName)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(store.t(.close)) { dismiss() } } }
            .alert(store.t(booking.kind == .block ? .unblock : booking.customerEmail.isEmpty || (booking.startsAt <= Date() && booking.seriesId == nil) ? .confirmCancelNoEmail : .confirmCancel), isPresented: $cancelling) {
                Button(store.t(booking.seriesId == nil ? .cancelBooking : .cancelOnlyThis), role: .destructive) { save(BookingPatch(status: .cancelled)) }
                if booking.seriesId != nil { Button(store.t(.cancelFollowing), role: .destructive) { save(BookingPatch(status: .cancelled, following: true)) } }
                Button(store.t(.close), role: .cancel) {}
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func save(_ patch: BookingPatch, day: Date? = nil) {
        action.run {
            _ = try await store.call("bookings/\(booking.id)", "PATCH", patch, as: Empty.self)
            onSaved(day)
            dismiss()
        }
    }
}
