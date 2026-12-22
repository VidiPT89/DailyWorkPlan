import SwiftUI

struct AgendaView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var scene
    @State private var day = Date()
    @State private var now = Date()
    @State private var loaded: (week: String, bookings: [Booking])?
    @State private var person: String?
    @State private var changes = 0
    @State private var error: String?
    @State private var adding: BookingKind?
    @State private var opened: Booking?
    @State private var move: Move?
    @State private var moveError: String?

    private var key: String { store.days.key(day) }
    /// Monday of the week on screen.
    private var monday: Date { store.days.monday(of: day) }
    private var week: String { store.days.key(monday) }
    /// Someone removed from the team cannot stay chosen.
    private var chosen: String? { store.team.count > 1 && store.team.contains { $0.id == person } ? person : nil }
    private var all: [Booking]? { loaded?.week == week ? loaded?.bookings.filter { chosen == nil || $0.staffId == chosen } : nil }
    private var bookings: [Booking]? {
        let start = store.days.calendar.startOfDay(for: day), end = store.days.calendar.startOfDay(for: store.days.add(1, to: day))
        return all?.filter { $0.startsAt < end && $0.endsAt > start }
    }
    private func open(_ p: Staff?) -> [OpenHours] {
        store.closures.contains(key, staff: p?.id) ? [] : (p?.hours ?? store.hours).filter { $0.weekday == store.days.weekday(day) }
    }
    /// One column per person. Bookings of someone who left the team get their own column.
    private var lanes: [Lane] {
        let list = bookings ?? []
        guard store.team.count > 1 else { return [Lane(id: "one", name: "", open: open(store.team.first), bookings: list)] }
        let people = store.team.filter { p in chosen == nil ? p.active || list.contains { $0.staffId == p.id } : p.id == chosen }
        let left = list.filter { b in !store.team.contains { $0.id == b.staffId } }
        return people.map { p in Lane(id: p.id, name: p.name, open: open(p), bookings: list.filter { $0.staffId == p.id }) }
            + (left.isEmpty ? [] : [Lane(id: "left", name: store.t(.leftTeam), open: [], bookings: left)])
    }

    private var summary: String {
        guard let bookings else { return " " }
        let n = bookings.filter { $0.kind == .booking }.count
        let off = store.closures.contains(key, staff: chosen ?? (store.team.count == 1 ? store.team[0].id : nil))
        if n == 0 { return store.t(off ? .dayOff : lanes.allSatisfy(\.open.isEmpty) ? .closedDay : .emptyDay) }
        return count(n)
    }
    private var next: String? {
        guard key == store.days.key(now), let b = bookings?.filter({ $0.kind == .booking && $0.status == .confirmed && $0.startsAt > now }).min(by: { $0.startsAt < $1.startsAt }) else { return nil }
        return "\(store.t(.nextUp)): \(clock(store.days.minute(b.startsAt))), \(b.customerName)"
    }
    private func count(_ n: Int) -> String { n == 1 ? store.t(.bookingsOne) : String(format: store.t(.bookingsMany), n) }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(day.formatted(Date.FormatStyle(locale: store.lang.locale, calendar: store.days.calendar, timeZone: store.days.calendar.timeZone).weekday(.wide).day().month(.wide)).capitalizedFirst.keepingDateTogether)
                            .font(.title.bold()).accessibilityIdentifier("dayTitle").accessibilityAddTraits(.isHeader)
                        Text(summary).foregroundStyle(.secondary)
                        if let next { Text(next).foregroundStyle(.secondary) }
                    }
                    HStack {
                        Button { day = store.days.add(-7, to: day) } label: { Image(systemName: "chevron.left").frame(minWidth: 24, minHeight: 28) }.accessibilityLabel(store.t(.previousWeek))
                        Button(store.t(.today)) { day = Date() }.frame(minHeight: 28).disabled(key == store.days.key(now))
                        Button { day = store.days.add(7, to: day) } label: { Image(systemName: "chevron.right").frame(minWidth: 24, minHeight: 28) }.accessibilityLabel(store.t(.nextWeek))
                        Spacer()
                        DatePicker(store.t(.day), selection: $day, displayedComponents: .date).labelsHidden()
                    }
                    .buttonStyle(.bordered)
                    WeekStrip(monday: monday, day: $day, today: store.days.key(now), bookings: all ?? [], label: count)
                    if store.team.count > 1 {
                        ScrollView(.horizontal) {
                            HStack { ForEach([nil] + store.team.map(\.id), id: \.self) { id in
                                let on = id == chosen
                                Button { person = id } label: { Text(store.team.first { $0.id == id }?.name ?? store.t(.everyone)).font(.subheadline.weight(.semibold)).frame(minHeight: 28) }
                                    .buttonStyle(.bordered).buttonBorderShape(.capsule).tint(on ? .accentColor : .secondary).accessibilityAddTraits(on ? .isSelected : [])
                            } }
                        }
                        .scrollIndicators(.hidden)
                    }
                    ErrorRow(code: error)
                    Timeline(day: day, now: now, lanes: lanes, move: $move) { opened = $0 }
                }
                .padding(.horizontal).padding(.bottom, 24)
            }
            .background(Color(.systemGroupedBackground))
            .refreshable { store.forceReload(); await load() }
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        Button(store.t(.newBooking), systemImage: "person.badge.plus") { adding = .booking }.disabled(store.services.isEmpty)
                        Button(store.t(.blockTime), systemImage: "nosign") { adding = .block }
                    } label: { Label(store.t(.add), systemImage: "plus") }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
        }
        // New online bookings show up while the app is open.
        .task(id: "\(week)|\(scene == .active)") {
            guard scene == .active else { return }
            while !Task.isCancelled {
                await load()
                try? await Task.sleep(for: .seconds(30))
            }
        }
        .sensoryFeedback(.success, trigger: changes)
        .sensoryFeedback(.selection, trigger: key)
        .sensoryFeedback(.impact, trigger: move?.booking.id) { $1 != nil }
        .sensoryFeedback(.selection, trigger: move?.minute)
        .alert(store.t(.moveTitle), isPresented: Binding(get: { move?.dropped == true }, set: { if !$0 { move = nil } }), presenting: move) { m in
            Button(store.t(.change)) { save(m) }
            Button(store.t(.cancel), role: .cancel) {}
        } message: { Text(describe($0)) }
        .alert(store.t(Copy.error(moveError ?? "server")), isPresented: Binding(get: { moveError != nil }, set: { if !$0 { moveError = nil } })) { Button(store.t(.close), role: .cancel) {} }
        .sheet(item: $adding) { kind in AddSheet(kind: kind, start: firstTime, staff: chosen ?? store.team.first?.id ?? "", services: store.services) { day = $0; changes += 1; Task { await load() } } }
        .sheet(item: $opened) { booking in BookingSheet(booking: booking) { day = $0 ?? day; changes += 1; Task { await load() } } }
    }

    /// Next quarter of an hour today, otherwise when the chosen person starts.
    private var firstTime: Date {
        let math = store.days
        if key == math.key(Date()) { return math.at(min((math.minute(Date()) / 15 + 1) * 15, 1425), on: day) }
        let hours = store.team.first { $0.id == chosen }?.hours ?? store.hours
        return math.at(hours.filter { $0.weekday == math.weekday(day) }.map(\.open).min() ?? 540, on: day)
    }
    private func describe(_ m: Move) -> String {
        let b = m.booking, old = store.days.minute(b.startsAt)
        let person = m.staffId == b.staffId ? nil : store.team.first { $0.id == m.staffId }?.name
        let first = [b.customerName.isEmpty ? b.note : b.customerName, "\(clock(old)) → \(clock(m.minute))", person].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
        return b.customerEmail.isEmpty || m.minute == old ? first : "\(first)\n\(store.t(.moveEmails))"
    }
    private func save(_ m: Move) {
        let patch = BookingPatch(startsAt: store.days.at(m.minute, on: day), staffId: m.staffId)
        Task {
            do {
                _ = try await store.call("bookings/\(m.booking.id)", "PATCH", patch, as: Empty.self)
                changes += 1
            } catch { moveError = (error as? APIError)?.code ?? "server" }
            await load()
        }
    }

    private func load() async {
        let asked = week, last = store.days.key(store.days.add(6, to: monday))
        let before = store.days.key(now)
        now = Date()
        // Left open since yesterday: show the new day, unless another one was chosen.
        if key == before, before != store.days.key(now) { day = now; return }
        do {
            let list = try await store.bookings(from: asked, to: last)
            guard asked == week else { return }
            loaded = (asked, list)
            error = nil
        } catch let e as APIError { if asked == week { error = e.code } } catch {}
    }
}

extension BookingKind: Identifiable { var id: String { rawValue } }
extension String { var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() } }

/// A booking being dragged to another time or person.
private struct Move {
    let booking: Booking
    var minute: Int
    var lane: String
    var staffId: String?
    /// Between the top of the block and the finger.
    let grab: CGFloat
    var dropped = false
}

/// Hold first, then drag, so that it never gets in the way of scrolling.
private struct HoldAndDrag: UIGestureRecognizerRepresentable {
    let enabled: Bool
    let action: (CGPoint, UIGestureRecognizer.State) -> Void
    /// The block is also a button, which would keep the touch to itself. Scrolling still excludes dragging.
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { !(other is UIPanGestureRecognizer) }
    }
    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator { Coordinator() }
    func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer {
        let g = UILongPressGestureRecognizer()
        g.delegate = context.coordinator
        g.minimumPressDuration = 0.35
        return g
    }
    func updateUIGestureRecognizer(_ g: UILongPressGestureRecognizer, context: Context) { g.isEnabled = enabled }
    func handleUIGestureRecognizerAction(_ g: UILongPressGestureRecognizer, context: Context) { action(context.converter.location(in: .named("lanes")), g.state) }
}

private struct Lane: Identifiable {
    let id, name: String
    let open: [OpenHours]
    let bookings: [Booking]
}

/// The whole week with the number of bookings of each day.
private struct WeekStrip: View {
    @Environment(Store.self) private var store
    let monday: Date
    @Binding var day: Date
    let today: String
    let bookings: [Booking]
    let label: (Int) -> String

    var body: some View {
        let math = store.days
        let style = Date.FormatStyle(locale: store.lang.locale, calendar: math.calendar, timeZone: math.calendar.timeZone)
        let counts = Dictionary(grouping: bookings.filter { $0.kind == .booking }) { math.key($0.startsAt) }.mapValues(\.count)
        HStack(spacing: 5) {
            ForEach(0..<7, id: \.self) { i in
                let date = math.add(i, to: monday), key = math.key(date), on = key == math.key(day), n = counts[key] ?? 0
                Button { day = date } label: {
                    VStack(spacing: 1) {
                        Text(date.formatted(style.weekday(.wide)).prefix(3)).font(.caption2)
                        Text("\(math.calendar.component(.day, from: date))").font(.headline).monospacedDigit().foregroundStyle(key == today && !on ? Color.orange : on ? Color(.systemBackground) : .primary)
                        Text(n > 0 ? "\(n)" : " ").font(.caption2.weight(.semibold)).monospacedDigit()
                    }
                    .foregroundStyle(on ? Color(.systemBackground) : .primary)
                    .frame(maxWidth: .infinity, minHeight: 58).background(on ? Color.accentColor : Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 10)).contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityLabel([key == today ? store.t(.today) : nil, date.formatted(style.weekday(.wide).day().month(.wide)), label(n)].compactMap { $0 }.joined(separator: ", ")).accessibilityAddTraits(on ? .isSelected : []).accessibilityIdentifier("day\(i)")
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
}

private struct Timeline: View {
    @Environment(Store.self) private var store
    @Environment(\.horizontalSizeClass) private var size
    @ScaledMetric(relativeTo: .body) private var hour: CGFloat = 76
    @ScaledMetric(relativeTo: .footnote) private var gutter: CGFloat = 54
    let day, now: Date
    let lanes: [Lane]
    @Binding var move: Move?
    @State private var width: CGFloat = 1
    let onOpen: (Booking) -> Void

    var body: some View {
        Group {
            // With many people the columns keep a readable width and scroll sideways.
            if lanes.count > (size == .compact ? 2 : 6) {
                ScrollView(.horizontal) { content.frame(width: gutter + CGFloat(lanes.count) * 140) }
            } else { content }
        }
        .padding(.leading, 12).padding(.vertical, 14)
        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 14))
    }

    private var content: some View {
        let math = store.days
        let spans = Dictionary(uniqueKeysWithValues: lanes.flatMap(\.bookings).map { ($0.id, math.span($0, on: day)) })
        let open = lanes.flatMap(\.open)
        let first = ([540] + open.map(\.open) + spans.values.map(\.lowerBound)).min()! / 60
        let last = (([1080] + open.map(\.close) + spans.values.map(\.upperBound)).max()! + 59) / 60
        let y = { (minute: Int) in CGFloat(minute - first * 60) / 60 * hour }
        let nowMinute = math.minute(now)
        let several = lanes.count > 1

        return VStack(spacing: 14) {
            if several {
                HStack(spacing: 0) { ForEach(lanes) { Text($0.name).font(.subheadline.weight(.semibold)).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 6).accessibilityAddTraits(.isHeader) } }.padding(.leading, gutter)
            }
            ZStack(alignment: .topLeading) {
                HStack(spacing: 2) {
                    ForEach(lanes) { lane in
                        ZStack(alignment: .topLeading) {
                            Color.clear
                            ForEach(lane.open, id: \.open) { h in
                                Rectangle().fill(Color.accentColor.opacity(0.07)).frame(height: y(h.close) - y(h.open)).offset(y: y(h.open))
                            }
                        }
                    }
                }
                .padding(.leading, gutter)
                ForEach(first...last, id: \.self) { h in
                    HStack(spacing: 0) {
                        Text(clock(h * 60)).font(.footnote).monospacedDigit().foregroundStyle(.secondary).frame(width: gutter, alignment: .leading)
                        Rectangle().fill(Color(.separator)).frame(height: 0.5)
                    }
                    .frame(height: 0).offset(y: y(h * 60)).accessibilityHidden(true)
                }
                HStack(spacing: 0) {
                    ForEach(lanes) { lane in
                        ZStack(alignment: .topLeading) {
                            Color.clear
                            ForEach(lane.bookings) { booking in
                                let span = spans[booking.id]!
                                let height = max(y(span.upperBound) - y(span.lowerBound) - 2, 24)
                                Block(booking: booking, minute: span.lowerBound, stacked: several && height > 34, person: lane.name) { if move == nil { onOpen(booking) } }
                                    .opacity(move?.booking.id == booking.id ? 0.4 : 1)
                                    .gesture(HoldAndDrag(enabled: canMove(booking)) { drag(booking, lane, $0, $1, first: first, top: y(span.lowerBound)) })
                                    .accessibilityHint(canMove(booking) ? store.t(.dragHint) : "")
                                    .frame(height: height).padding(.leading, several ? 3 : 6).padding(.trailing, several ? 3 : 6).offset(y: y(span.lowerBound) + 1)
                            }
                            if let move, move.lane == lane.id {
                                let length = move.booking.endsAt.timeIntervalSince(move.booking.startsAt) / 60
                                Text(clock(move.minute)).font(.subheadline.bold()).monospacedDigit().padding(.leading, 12).padding(.top, 3)
                                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                                    .background(Color(.systemBackground), in: .rect(cornerRadius: 7))
                                    .overlay { RoundedRectangle(cornerRadius: 7).strokeBorder(Color.accentColor, style: .init(lineWidth: 2, dash: [5, 3])) }
                                    .shadow(color: .black.opacity(0.2), radius: 6, y: 2)
                                    .frame(height: max(length / 60 * hour - 2, 28)).padding(.horizontal, several ? 3 : 6).offset(y: y(move.minute) + 1).allowsHitTesting(false).accessibilityHidden(true)
                            }
                        }
                    }
                }
                .padding(.leading, gutter)
                if math.key(day) == math.key(now), (first * 60...last * 60).contains(nowMinute) {
                    Rectangle().fill(.orange).frame(height: 2).padding(.leading, gutter - 4).offset(y: y(nowMinute)).allowsHitTesting(false).accessibilityHidden(true)
                }
            }
            .frame(maxWidth: .infinity).frame(height: y(last * 60), alignment: .topLeading)
            .coordinateSpace(.named("lanes")).onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }

    private func canMove(_ b: Booking) -> Bool {
        let start = store.days.calendar.startOfDay(for: day)
        return b.status == .confirmed && b.startsAt >= start && b.endsAt <= store.days.calendar.startOfDay(for: store.days.add(1, to: day))
    }
    private func drag(_ b: Booking, _ own: Lane, _ at: CGPoint, _ state: UIGestureRecognizer.State, first: Int, top: CGFloat) {
        let start = store.days.minute(b.startsAt), length = Int(b.endsAt.timeIntervalSince(b.startsAt) / 60)
        switch state {
        case .began: move = Move(booking: b, minute: start, lane: own.id, staffId: b.staffId, grab: at.y - top)
        case .changed:
            guard var m = move, m.booking.id == b.id, !lanes.isEmpty else { return }
            let minute = Int(((at.y - m.grab) / hour * 60 / 15).rounded()) * 15 + first * 60
            // Until it really moves, the exact time stays, even one like 10:20.
            m.minute = abs(at.y - m.grab - top) < 8 ? start : max(0, min(1440 - length, minute))
            let index = Int((at.x - gutter) / max(width - gutter, 1) * CGFloat(lanes.count)), lane = lanes[max(0, min(lanes.count - 1, index))]
            let real = store.team.contains { $0.id == lane.id }
            (m.lane, m.staffId) = real ? (lane.id, lane.id) : (own.id, b.staffId)
            move = m
        case .ended:
            guard let m = move, m.booking.id == b.id, m.minute != start || m.staffId != b.staffId else { move = nil; return }
            move?.dropped = true
        default: move = nil
        }
    }
}

private struct Block: View {
    @Environment(Store.self) private var store
    let booking: Booking
    let minute: Int
    /// Time above the name, for narrow columns.
    let stacked: Bool
    let person: String
    let action: () -> Void

    var body: some View {
        let isBlock = booking.kind == .block
        let live = booking.status == .confirmed && !isBlock
        let title = isBlock ? (booking.note.isEmpty ? store.t(.blocked) : booking.note) : booking.customerName.isEmpty ? store.t(.erased) : booking.customerName
        let detail = [booking.serviceName, booking.status == .confirmed ? "" : store.t(Copy.Key(rawValue: booking.status.rawValue)!)].filter { !$0.isEmpty }.joined(separator: " · ")
        Button(action: action) {
            let time = Text(clock(minute)).font(.footnote.weight(.semibold)).monospacedDigit()
            let name = Text(title).font(.subheadline.bold()).strikethrough(booking.status == .no_show)
            Group {
                if stacked {
                    VStack(alignment: .leading, spacing: 0) { time; name }
                } else {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        // In a narrow, short block the name matters more. The position already shows the time.
                        if person.isEmpty { time }
                        name.layoutPriority(1)
                        Text(detail).font(.footnote).foregroundStyle(.secondary)
                    }
                }
            }
            .lineLimit(1).padding(.leading, 12).padding(.trailing, 6).padding(.vertical, stacked ? 3 : 5)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(live ? Color.accentColor.opacity(0.18) : Color(.systemGray5))
            .overlay(alignment: .leading) { Rectangle().fill(live ? Color.accentColor : Color(.systemGray2)).frame(width: 4) }
            .clipShape(.rect(cornerRadius: 7)).contentShape(.rect)
        }
        .buttonStyle(.plain).foregroundStyle(live ? Color.primary : Color.secondary)
        .accessibilityElement(children: .ignore).accessibilityLabel([clock(minute), title, detail, person].filter { !$0.isEmpty }.joined(separator: ", ")).accessibilityAddTraits(.isButton)
    }
}

private extension String {
    /// Only the space after the comma may break the line.
    var keepingDateTogether: String { split(separator: ", ").map { $0.replacing(" ", with: "\u{a0}") }.joined(separator: ", ") }
}
