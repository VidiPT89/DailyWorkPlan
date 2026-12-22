import SwiftUI

struct HoursView: View {
    @Environment(Store.self) private var store
    @State private var draft: [OpenHours] = []
    /// What the draft started from.
    @State private var base: [OpenHours] = []
    @State private var action = Action()

    var body: some View {
        Form {
            Section { ErrorRow(code: action.error) } footer: { Text(store.t(.hoursText)) }
            WeekFields(hours: $draft)
        }
        .navigationTitle(store.t(.hours))
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button(store.t(.save)) {
                    let new = draft
                    action.run {
                        guard hoursAreValid(new) else { throw APIError(code: "overlap") }
                        try await store.save(new)
                        (draft, base) = (store.hours, store.hours)
                    }
                }
                .disabled(draft == base || action.busy)
            }
        }
        // News from the server only enters where nobody is editing.
        .onChange(of: store.hours, initial: true) { _, new in
            if draft == base { draft = new }
            base = new
        }
    }
}

/// One section for each day of the week, inside a form.
struct WeekFields: View {
    @Environment(Store.self) private var store
    @Binding var hours: [OpenHours]

    var body: some View {
        ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { day in
            let periods = hours.indices.filter { hours[$0].weekday == day }
            Section(weekdayName(day)) {
                if periods.isEmpty { Text(store.t(.closed)).foregroundStyle(.secondary) }
                ForEach(periods, id: \.self) { i in
                    HStack {
                        DatePicker("\(weekdayName(day)), \(store.t(.time))", selection: time(i, \.open), displayedComponents: .hourAndMinute).labelsHidden()
                        Text("–").accessibilityHidden(true)
                        DatePicker("\(weekdayName(day)), \(store.t(.until))", selection: time(i, \.close), displayedComponents: .hourAndMinute).labelsHidden()
                        Spacer()
                        Button(role: .destructive) { hours.remove(at: i) } label: { Image(systemName: "minus.circle").imageScale(.large).frame(minWidth: 44, minHeight: 44) }
                            .buttonStyle(.borderless).accessibilityLabel(store.t(.remove))
                    }
                }
                let close = periods.map { hours[$0].close }.max() ?? 480
                if close < 1380 {
                    Button(store.t(.addPeriod)) { hours.append(OpenHours(weekday: day, open: close + 60, close: min(close + 300, 1440))) }
                }
            }
        }
    }

    private func weekdayName(_ day: Int) -> String {
        var c = Calendar(identifier: .gregorian)
        c.locale = store.lang.locale
        return c.weekdaySymbols[day].capitalizedFirst
    }

    /// A fixed winter day avoids clock changes while editing.
    private func time(_ index: Int, _ field: WritableKeyPath<OpenHours, Int>) -> Binding<Date> {
        let reference = store.days.calendar.date(from: DateComponents(year: 2026, month: 1, day: 15))!
        return Binding {
            guard hours.indices.contains(index) else { return reference }
            return store.days.at(hours[index][keyPath: field] % 1440, on: reference)
        } set: { date in
            guard hours.indices.contains(index) else { return }
            let minute = store.days.minute(date)
            hours[index][keyPath: field] = field == \OpenHours.close && minute == 0 ? 1440 : minute
        }
    }
}
