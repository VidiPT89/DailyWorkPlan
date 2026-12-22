import SwiftUI

/// Each choice is saved as soon as it is made.
struct RulesView: View {
    @Environment(Store.self) private var store
    @State private var action = Action()

    var body: some View {
        Form {
            Section {
                ErrorRow(code: action.error)
                rule(.minNotice, \.minNotice, Rules.notice, { $0 == 0 ? store.t(.noLimit) : span($0) }) { .init(minNotice: $0) }
                rule(.cancelNotice, \.cancelNotice, Rules.notice, { $0 == 0 ? store.t(.noLimit) : "\(span($0)) \(store.t(.before))" }) { .init(cancelNotice: $0) }
                rule(.buffer, \.buffer, Rules.buffer, span) { .init(buffer: $0) }
                rule(.maxDays, \.maxDays, Rules.maxDays, { "\($0) \(store.t(.daysUnit))" }) { .init(maxDays: $0) }
            } footer: { Text(store.t(.rulesText)) }
            Section {
                reminder(.reminderDay, \.reminderDay) { .init(reminderDay: $0) }
                reminder(.reminderHour, \.reminderHour) { .init(reminderHour: $0) }
                reminder(.rebookEmail, \.rebookEmail) { .init(rebookEmail: $0) }
            } header: { Text(store.t(.reminders)) } footer: { Text(store.t(.rebookText)) }
        }
        .navigationTitle(store.t(.rules)).navigationBarTitleDisplayMode(.inline)
    }

    private func reminder(_ title: Copy.Key, _ value: KeyPath<Business, Bool>, _ patch: @escaping (Bool) -> Store.BusinessPatch) -> some View {
        Toggle(store.t(title), isOn: Binding { store.business?[keyPath: value] ?? false } set: { on in action.run { try await store.save(patch(on)) } }).disabled(action.busy)
    }
    private func rule(_ title: Copy.Key, _ value: KeyPath<Business, Int>, _ options: [Int], _ label: @escaping (Int) -> String, _ patch: @escaping (Int) -> Store.BusinessPatch) -> some View {
        Picker(store.t(title), selection: Binding { store.business?[keyPath: value] ?? 0 } set: { new in action.run { try await store.save(patch(new)) } }) {
            ForEach(options, id: \.self) { Text(label($0)).tag($0) }
        }
        .disabled(action.busy)
    }
}

struct TimeOffView: View {
    @Environment(Store.self) private var store
    @State private var from = Date()
    @State private var to = Date()
    @State private var note = ""
    @State private var person: String?
    @State private var conflicts = 0
    @State private var action = Action()

    var body: some View {
        Form {
            Section {
                ErrorRow(code: action.error)
                if conflicts > 0 { Label("\(store.t(.conflicts)) \(conflicts)", systemImage: "calendar.badge.exclamationmark").foregroundStyle(.orange) }
                if store.closures.timeOff.isEmpty { Text(store.t(.noTimeOff)).foregroundStyle(.secondary) }
                ForEach(store.closures.timeOff) { r in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(r.startsOn == r.endsOn ? day(r.startsOn) : "\(day(r.startsOn)) – \(day(r.endsOn))").fontWeight(.semibold)
                            let detail = [who(r.staffId), r.note].filter { !$0.isEmpty }.joined(separator: " · ")
                            if !detail.isEmpty { Text(detail).font(.subheadline).foregroundStyle(.secondary) }
                        }
                        Spacer()
                        Button(role: .destructive) { conflicts = 0; action.run { try await store.removeTimeOff(r.id) } } label: { Image(systemName: "minus.circle").imageScale(.large).frame(minWidth: 44, minHeight: 44) }
                            .buttonStyle(.borderless).accessibilityLabel("\(store.t(.remove)) \(day(r.startsOn))")
                    }
                }
            } footer: { Text(store.t(.timeOffText)) }
            if Rules.holidayZones.contains(store.business?.timezone ?? "") {
                Toggle(store.t(.closeHolidays), isOn: Binding { store.business?.closeHolidays ?? false } set: { on in action.run { try await store.save(.init(closeHolidays: on)) } }).disabled(action.busy)
            }
            Section(store.t(.addTimeOff)) {
                DatePicker(store.t(.from), selection: $from, displayedComponents: .date)
                DatePicker(store.t(.until), selection: $to, in: from..., displayedComponents: .date)
                if store.team.count > 1 {
                    Picker(store.t(.person), selection: $person) {
                        Text(store.t(.everyone)).tag(String?.none)
                        ForEach(store.team) { Text($0.name).tag(String?.some($0.id)) }
                    }
                }
                TextField("\(store.t(.note)) (\(store.t(.optional)))", text: $note)
                Button(store.t(.add)) {
                    let (a, b, text, staff) = (store.days.key(from), store.days.key(max(from, to)), note, person)
                    action.run { conflicts = try await store.addTimeOff(from: a, to: b, note: text, staff: staff); note = "" }
                }
                .disabled(action.busy || note.count > 100).accessibilityIdentifier("addTimeOff")
            }
        }
        .navigationTitle(store.t(.timeOff)).navigationBarTitleDisplayMode(.inline)
        .onChange(of: from) { if to < from { to = from } }
    }
    private func who(_ id: String?) -> String {
        store.team.count < 2 ? "" : id == nil ? store.t(.everyone) : store.team.first { $0.id == id }?.name ?? ""
    }
    private func day(_ key: String) -> String {
        store.days.date(key).formatted(Date.FormatStyle(locale: store.lang.locale, calendar: store.days.calendar, timeZone: store.days.calendar.timeZone).day().month(.abbreviated).year())
    }
}
