import Charts
import SwiftUI

struct SummaryView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var scene
    @State private var length = 30
    @State private var loaded: (length: Int, stats: Stats)?
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker(store.t(.period), selection: $length) {
                        Text(store.t(.last7)).tag(7)
                        Text(store.t(.last30)).tag(30)
                        Text(store.t(.last90)).tag(90)
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
                }
                ErrorRow(code: error)
                if let s = loaded?.stats {
                    Section {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 130), alignment: .topLeading)], alignment: .leading, spacing: 18) {
                            figure(.history, "\(s.bookings)")
                            figure(.valueOfBookings, money(s.valueCents, store.lang))
                            figure(.occupancy, s.occupancy.map { "\($0)%" } ?? "–")
                            figure(.noShows, "\(s.noShows)")
                            figure(.next7, "\(s.next7)")
                        }
                        .padding(.vertical, 6)
                    } footer: { Text(store.t(.valueHint)) }
                    if s.bookings == 0 { Text(store.t(.noStats)).foregroundStyle(.secondary) } else {
                        Section(store.t(loaded?.length == 90 ? .perWeek : .perDay)) { Columns(bars: groups(s.days, of: loaded?.length == 90 ? 7 : 1)) }
                        Section(store.t(.topServices)) { ranking(s.services) }
                        if !s.staff.isEmpty { Section(store.t(.byPerson)) { ranking(s.staff) } }
                    }
                }
            }
            .opacity(loaded == nil || loaded?.length == length ? 1 : 0.5)
            .overlay { if loaded == nil && error == nil { ProgressView() } }
            .navigationTitle(store.t(.summary))
            .refreshable { await load() }
        }
        .task(id: "\(length)|\(scene == .active)") { if scene == .active { await load() } }
    }

    private func load() async {
        let asked = length
        do {
            let stats = try await store.stats(days: asked)
            if asked == length { (loaded, error) = ((asked, stats), nil) }
        } catch let e as APIError { if asked == length { error = e.code } } catch {}
    }
    private func figure(_ label: Copy.Key, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(store.t(label)).font(.subheadline).foregroundStyle(.secondary)
            Text(value).font(.title.weight(.semibold))
        }
        .accessibilityElement(children: .combine)
    }
    private func ranking(_ items: [Stats.Named]) -> some View {
        let highest = Double(items.map(\.count).max() ?? 1)
        return ForEach(items, id: \.name) { i in
            VStack(alignment: .leading, spacing: 5) {
                HStack { Text(i.name); Spacer(); Text("\(i.count)").fontWeight(.semibold).monospacedDigit() }
                GeometryReader { g in
                    UnevenRoundedRectangle(bottomTrailingRadius: 4, topTrailingRadius: 4).fill(Color.accentColor).frame(width: g.size.width * Double(i.count) / highest)
                }
                .frame(height: 10).accessibilityHidden(true)
            }
            .accessibilityElement(children: .combine)
        }
    }
}

struct DayGroup: Equatable, Identifiable {
    let from, to: String
    let count: Int
    var id: String { from }
}

/// Ninety bars are too many to read, so long periods are shown in groups of seven days, counted back from today.
func groups(_ days: [Stats.Day], of size: Int) -> [DayGroup] {
    stride(from: days.count, to: 0, by: -size).reversed().map { end in
        let part = days[max(0, end - size)..<end]
        return DayGroup(from: part.first!.date, to: part.last!.date, count: part.reduce(0) { $0 + $1.count })
    }
}

private struct Columns: View {
    @Environment(Store.self) private var store
    let bars: [DayGroup]
    @State private var picked: String?

    var body: some View {
        let every = max(1, Int((Double(bars.count) / 5).rounded(.up)))
        let labels = bars.enumerated().filter { (bars.count - 1 - $0.offset) % every == 0 }.map(\.element.from)
        VStack(alignment: .leading, spacing: 8) {
            let b = bars.first { $0.from == picked }
            Text(b.map { "\(label($0)): \($0.count)" } ?? " ").font(.subheadline.weight(.semibold)).accessibilityHidden(true)
            Chart(bars) { bar in
                BarMark(x: .value(store.t(.day), bar.from), y: .value(store.t(.history), bar.count), width: bars.count > 14 ? .ratio(0.7) : .fixed(18))
                    .clipShape(.rect(topLeadingRadius: 4, topTrailingRadius: 4))
                    .foregroundStyle(Color.accentColor.opacity(picked == nil || picked == bar.from ? 1 : 0.45))
                    .accessibilityLabel(label(bar)).accessibilityValue("\(bar.count)")
            }
            .chartXSelection(value: $picked)
            .chartXAxis { AxisMarks(values: labels) { v in AxisValueLabel { if let d = v.as(String.self) { Text(short(d)).fixedSize() } } } }
            .chartYAxis { AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) }
            .frame(height: 190)
        }
        .padding(.vertical, 6)
    }
    private func label(_ b: DayGroup) -> String { b.from == b.to ? short(b.from) : "\(short(b.from)) – \(short(b.to))" }
    private func short(_ key: String) -> String {
        store.days.date(key).formatted(Date.FormatStyle(locale: store.lang.locale, calendar: store.days.calendar, timeZone: store.days.calendar.timeZone).day().month(.twoDigits))
    }
}
