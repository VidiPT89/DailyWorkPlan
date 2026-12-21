import SwiftUI

struct RootView: View {
    @EnvironmentObject private var settings: AppSettings
    @StateObject private var store = BookingStore()
    @State private var showSplash = true

    var body: some View {
        ZStack {
            TabView {
                HomeView()
                    .tabItem { Label(settings.t(.home), systemImage: "house") }
                BookingsView()
                    .tabItem { Label(settings.t(.bookings), systemImage: "calendar") }
                SettingsView()
                    .tabItem { Label(settings.t(.settings), systemImage: "gearshape") }
            }
            .environmentObject(store)
            .tint(Color(red: 0.72, green: 0.38, blue: 0.18))

            if showSplash {
                SplashView {
                    withAnimation(.easeInOut(duration: 0.45)) { showSplash = false }
                }
                .transition(.opacity)
            }
        }
    }
}

struct SplashView: View {
    @EnvironmentObject private var settings: AppSettings
    var onDone: () -> Void

    var body: some View {
        VStack(spacing: 18) {
            Spacer()
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color(red: 0.72, green: 0.38, blue: 0.18))
                .frame(width: 92, height: 92)
                .overlay(Text("DW").font(.title.weight(.semibold)).foregroundStyle(.white))
            Text(settings.t(.appName))
                .font(.largeTitle.weight(.semibold))
            Text(settings.t(.tagline))
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 32)
            Spacer()
            VStack(spacing: 6) {
                Text(settings.t(.developedBy)).font(.footnote.weight(.medium))
                Link("https://ividi.dev/", destination: URL(string: "https://ividi.dev/")!)
                Link("https://github.com/VidiPT89/", destination: URL(string: "https://github.com/VidiPT89/")!)
            }
            .font(.footnote)
            .padding(.bottom, 36)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
        .onAppear {
            DispatchQueue.main.asyncAfter(deadline: .now() + 3.0, execute: onDone)
        }
        .onTapGesture(perform: onDone)
    }
}

struct HomeView: View {
    @EnvironmentObject private var settings: AppSettings

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(settings.t(.heroTitle))
                        .font(.largeTitle.weight(.semibold))
                    Text(settings.t(.heroLead))
                        .foregroundStyle(.secondary)
                    Text(settings.t(.sampleNote))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    ForEach(Catalog.businesses) { business in
                        NavigationLink(value: business) {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(settings.language == .pt ? business.placePt : business.placeEn)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                Text(business.name).font(.title3.weight(.semibold))
                                Text(settings.language == .pt ? business.taglinePt : business.taglineEn)
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(16)
                            .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(20)
            }
            .navigationTitle(settings.t(.appName))
            .navigationDestination(for: BusinessItem.self) { business in
                BusinessView(business: business)
            }
        }
    }
}

struct BusinessView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var store: BookingStore
    let business: BusinessItem
    @State private var service: ServiceItem?
    @State private var dayOffset = 0
    @State private var hour = 10
    @State private var name = ""
    @State private var email = ""
    @State private var done = false

    var body: some View {
        Form {
            Section {
                Text(settings.language == .pt ? business.taglinePt : business.taglineEn)
            }
            Section(settings.t(.book)) {
                ForEach(business.services) { item in
                    Button {
                        service = item
                    } label: {
                        HStack {
                            VStack(alignment: .leading) {
                                Text(settings.language == .pt ? item.namePt : item.nameEn)
                                Text("\(item.minutes) \(settings.t(.minutes))")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                            if service?.id == item.id { Image(systemName: "checkmark") }
                        }
                    }
                }
            }
            Section(settings.t(.pickDay)) {
                Picker(settings.t(.pickDay), selection: $dayOffset) {
                    ForEach(0..<7, id: \.self) { offset in
                        Text(dayLabel(offset)).tag(offset)
                    }
                }
                Picker(settings.t(.openTimes), selection: $hour) {
                    ForEach([9, 10, 11, 12, 15, 16, 17], id: \.self) { value in
                        Text(String(format: "%02d:00", value)).tag(value)
                    }
                }
            }
            Section {
                TextField(settings.t(.name), text: $name)
                TextField(settings.t(.email), text: $email)
                    .textInputAutocapitalization(.never)
                    .keyboardType(.emailAddress)
                Button(settings.t(.confirm)) { confirm() }
                    .disabled(service == nil || name.count < 2 || !email.contains("@"))
            }
            if done {
                Section { Text(settings.t(.confirmed)) }
            }
        }
        .navigationTitle(business.name)
        .onAppear { if service == nil { service = business.services.first } }
    }

    private func dayLabel(_ offset: Int) -> String {
        let date = Calendar.current.date(byAdding: .day, value: offset, to: Date()) ?? Date()
        return date.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))
    }

    private func confirm() {
        guard let service else { return }
        var components = Calendar.current.dateComponents([.year, .month, .day], from: Date())
        let base = Calendar.current.date(byAdding: .day, value: dayOffset, to: Date()) ?? Date()
        components = Calendar.current.dateComponents([.year, .month, .day], from: base)
        components.hour = hour
        components.minute = 0
        let starts = Calendar.current.date(from: components) ?? Date()
        store.add(
            LocalBooking(
                id: UUID().uuidString,
                businessName: business.name,
                serviceName: settings.language == .pt ? service.namePt : service.nameEn,
                startsAt: starts,
                customerName: name,
                customerEmail: email,
                cancelled: false
            )
        )
        done = true
    }
}

struct BookingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var store: BookingStore

    var body: some View {
        NavigationStack {
            List {
                if store.bookings.isEmpty {
                    Text(settings.t(.empty)).foregroundStyle(.secondary)
                }
                ForEach(store.bookings) { booking in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(booking.businessName).font(.headline)
                        Text(booking.serviceName).foregroundStyle(.secondary)
                        Text(booking.startsAt.formatted(date: .abbreviated, time: .shortened))
                        if booking.cancelled {
                            Text(settings.t(.cancelled)).font(.caption)
                        } else {
                            Button(settings.t(.cancel)) { store.cancel(booking.id) }
                        }
                    }
                    .padding(.vertical, 4)
                }
            }
            .navigationTitle(settings.t(.myBookings))
        }
    }
}

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings

    var body: some View {
        NavigationStack {
            Form {
                Section(settings.t(.language)) {
                    Picker(settings.t(.language), selection: $settings.language) {
                        Text(settings.t(.languagePt)).tag(AppLanguage.pt)
                        Text(settings.t(.languageEn)).tag(AppLanguage.en)
                    }
                    .pickerStyle(.inline)
                }
                Section(settings.t(.appearance)) {
                    Picker(settings.t(.appearance), selection: $settings.appearance) {
                        Text(settings.t(.light)).tag(Appearance.light)
                        Text(settings.t(.dark)).tag(Appearance.dark)
                        Text(settings.t(.system)).tag(Appearance.system)
                    }
                    .pickerStyle(.inline)
                }
                Section {
                    Text(settings.t(.settingsLead)).foregroundStyle(.secondary)
                    Text(settings.t(.developedBy))
                    Link("https://ividi.dev/", destination: URL(string: "https://ividi.dev/")!)
                    Link("https://github.com/VidiPT89/", destination: URL(string: "https://github.com/VidiPT89/")!)
                }
            }
            .navigationTitle(settings.t(.settings))
        }
    }
}
