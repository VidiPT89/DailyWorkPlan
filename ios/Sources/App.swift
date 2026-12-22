import SwiftUI
import UserNotifications

@main
struct DailyWorkPlanApp: App {
    @State private var store = Store()
    init() { UNUserNotificationCenter.current().delegate = Notices.Presenter.shared }
    @State private var intro = !ProcessInfo.processInfo.arguments.contains("-skipIntro")
    var body: some Scene {
        WindowGroup {
            // The app loads behind the presentation, so nobody waits for it.
            ZStack {
                RootView()
                if intro { IntroView { withAnimation(.easeIn(duration: 0.3)) { intro = false } }.transition(.opacity) }
            }
                .environment(store)
                .environment(\.locale, store.lang.locale)
                .environment(\.timeZone, store.days.calendar.timeZone)
                .environment(\.calendar, store.days.calendar)
                .preferredColorScheme(store.appearance.scheme)
                .task { await store.start() }
        }
    }
}

struct RootView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var scene
    private enum Page { case agenda, clients, summary, business, settings }
    @State private var page = Page.agenda
    var body: some View {
        switch store.phase {
        case .starting: ProgressView().controlSize(.large)
        case .signedOut: AuthView()
        case .failed(let code):
            ContentUnavailableView {
                Label(store.t(Copy.error(code)), systemImage: "wifi.exclamationmark")
            } actions: {
                Button(store.t(.retry)) { Task { await store.start() } }.buttonStyle(.borderedProminent)
                Button(store.t(.logout)) { Task { await store.signOut() } }
            }
        case .ready:
            VStack(spacing: 0) {
                if store.isDemo { DemoBanner() } else if store.offline, let date = store.savedAt { OfflineBanner(date: date) }
                tabs
            }
        }
    }
    private var tabs: some View {
        TabView(selection: $page) {
            Tab(store.t(.agenda), systemImage: "calendar.day.timeline.left", value: Page.agenda) { AgendaView() }
            Tab(store.t(.clients), systemImage: "person.2", value: .clients) { ClientsView() }
            Tab(store.t(.summary), systemImage: "chart.bar", value: .summary) { SummaryView() }
            Tab(store.t(.business), systemImage: "storefront", value: .business) { BusinessView() }
            Tab(store.t(.settings), systemImage: "gearshape", value: .settings) { SettingsView() }
        }
        // The agenda looks for new bookings by itself.
        .task(id: "\(page)|\(scene == .active)") {
            while page != .agenda, scene == .active, !Task.isCancelled {
                await store.refreshNear()
                try? await Task.sleep(for: .seconds(30))
            }
        }
    }
}

/// Everything the public page is made of.
struct BusinessView: View {
    @Environment(Store.self) private var store
    var body: some View {
        NavigationStack {
            List {
                Section {
                    NavigationLink { ServicesView() } label: { Label(store.t(.services), systemImage: "list.bullet") }
                    NavigationLink { TeamView() } label: { Label(store.t(.team), systemImage: "person.2.crop.square.stack") }
                    NavigationLink { PageView() } label: { Label(store.t(.page), systemImage: "macwindow") }
                }
                Section {
                    NavigationLink { HoursView() } label: { Label(store.t(.hours), systemImage: "clock") }
                    NavigationLink { TimeOffView() } label: { Label(store.t(.timeOff), systemImage: "sun.max") }
                    NavigationLink { RulesView() } label: { Label(store.t(.rules), systemImage: "checklist") }
                }
            }
            .navigationTitle(store.t(.business))
        }
    }
}

private struct DemoBanner: View {
    @Environment(Store.self) private var store
    var body: some View {
        HStack {
            Text(store.t(.demoBanner)).font(.footnote.weight(.semibold))
            Spacer()
            Button(store.t(.leaveDemo)) { store.endDemo() }.font(.footnote.weight(.bold)).buttonStyle(.bordered).tint(.white).accessibilityIdentifier("leaveDemo")
        }
        .foregroundStyle(.white).padding(.horizontal, 16).padding(.vertical, 6).frame(maxWidth: .infinity)
        .background(Color(hex: 0x9C3F22).ignoresSafeArea(edges: .top))
    }
}

private struct OfflineBanner: View {
    @Environment(Store.self) private var store
    let date: Date
    var body: some View {
        let math = store.days
        let style = Date.FormatStyle(locale: store.lang.locale, calendar: math.calendar, timeZone: math.calendar.timeZone)
        Label(String(format: store.t(.offline), date.formatted(style.day().month(.wide).hour().minute())), systemImage: "wifi.slash")
            .font(.footnote.weight(.semibold)).padding(.horizontal, 16).padding(.vertical, 10).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.systemGray5).ignoresSafeArea(edges: .top)).accessibilityIdentifier("offline")
    }
}

/// Runs one action at a time and shows its error next to the button that caused it.
@MainActor @Observable
final class Action {
    private(set) var busy = false
    var error: String?
    func run(_ work: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }
        busy = true
        error = nil
        Task {
            do { try await work() } catch let e as APIError { error = e.code } catch is CancellationError {} catch { self.error = "server" }
            busy = false
        }
    }
}

struct ErrorRow: View {
    @Environment(Store.self) private var store
    let code: String?
    var body: some View {
        if let code {
            Label(store.t(Copy.error(code)), systemImage: "exclamationmark.triangle.fill").foregroundStyle(.red).accessibilityIdentifier("error")
                .onChange(of: code, initial: true) { AccessibilityNotification.Announcement(store.t(Copy.error($1))).post() }
        }
    }
}
