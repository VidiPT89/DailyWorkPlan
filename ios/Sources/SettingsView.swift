import SwiftUI

struct SettingsView: View {
    @Environment(Store.self) private var store
    @State private var patch = Fields()
    /// What the fields started from.
    @State private var base = Fields()
    @State private var saved = false
    @State private var deleting = false
    @State private var password = ""
    @State private var action = Action()
    @State private var account = Action()
    @State private var denied = false

    private struct Fields: Equatable { var name = "", phone = "", contactEmail = "", address = "", locale = "en", timezone = "" }
    private var changed: Bool { patch != base }

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            Form {
                Section {
                    TextField(store.t(.businessName), text: $patch.name)
                    TextField(store.t(.phone), text: $patch.phone).keyboardType(.phonePad)
                    TextField(store.t(.contactEmail), text: $patch.contactEmail).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    TextField(store.t(.address), text: $patch.address)
                    Picker(store.t(.emailLanguage), selection: $patch.locale) { ForEach(Lang.allCases, id: \.self) { Text($0.name).tag($0.rawValue) } }
                    Picker(store.t(.timezone), selection: $patch.timezone) {
                        ForEach(Set(TimeZone.knownTimeZoneIdentifiers + [patch.timezone]).sorted(), id: \.self) { Text($0.replacing("_", with: " ")).tag($0) }
                    }
                    .pickerStyle(.navigationLink)
                    Button(store.t(saved && !changed ? .saved : .save)) {
                        // Only what was edited, so that a change made on the website meanwhile is not undone.
                        let new = { (field: KeyPath<Fields, String>) in patch[keyPath: field] == base[keyPath: field] ? nil : patch[keyPath: field].trimmingCharacters(in: .whitespaces) }
                        let p = Store.BusinessPatch(name: new(\.name), phone: new(\.phone), address: new(\.address), contactEmail: new(\.contactEmail), locale: new(\.locale), timezone: new(\.timezone))
                        action.run { try await store.save(p); base = patch; fill(); saved = true }
                    }
                    .disabled(!changed || patch.name.trimmingCharacters(in: .whitespaces).count < 2 || action.busy)
                    ErrorRow(code: action.error)
                } header: { Text(store.t(.business)) } footer: { Text(store.t(.contactHint)) }
                Section {
                    Picker(store.t(.language), selection: $store.lang) { ForEach(Lang.allCases, id: \.self) { Text($0.name).tag($0) } }
                    Picker(store.t(.appearance), selection: $store.appearance) {
                        ForEach(Appearance.allCases, id: \.self) { Text(store.t(Copy.Key(rawValue: $0.rawValue)!)).tag($0) }
                    }
                }
                if !store.isDemo {
                    Section {
                        Picker(store.t(.noticeBefore), selection: Binding(get: { store.noticeMinutes }, set: { notices(minutes: $0, new: store.noticeNew) })) {
                            ForEach(Notices.choices, id: \.self) { Text($0 == 0 ? store.t(.never) : span($0)).tag($0) }
                        }
                        Toggle(store.t(.noticeNew), isOn: Binding(get: { store.noticeNew }, set: { notices(minutes: store.noticeMinutes, new: $0) }))
                        if denied, let url = URL(string: UIApplication.openNotificationSettingsURLString) { Link(store.t(.noticesDenied), destination: url) }
                    } header: { Text(store.t(.notices)) } footer: { Text(store.t(.noticesText)) }
                }
                Section(store.t(.aboutApp)) {
                    LabeledContent(store.t(.version), value: Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")
                    Text(Credits.text)
                    ForEach(Credits.links, id: \.self) { Link($0.absoluteString, destination: $0) }
                    if let url = API.baseURL?.appending(path: "privacy") { Link(store.t(.privacy), destination: url) }
                }
                if !store.isDemo {
                    Section(store.t(.account)) {
                        if let url = API.baseURL?.appending(path: "forgot") { Link(store.t(.changePassword), destination: url) }
                        Button(store.t(.logout)) { Task { await store.signOut() } }
                        Button(store.t(.deleteAccount), role: .destructive) { password = ""; deleting = true }
                        ErrorRow(code: account.error)
                    }
                }
            }
            .navigationTitle(store.t(.settings))
            .alert(store.t(.deleteAccount), isPresented: $deleting) {
                SecureField(store.t(.password), text: $password)
                Button(store.t(.deleteAccount), role: .destructive) { let p = password; account.run { try await store.deleteAccount(password: p) } }
                Button(store.t(.cancel), role: .cancel) {}
            } message: { Text(store.t(.deleteText)) }
        }
        .onChange(of: store.business, initial: true) { fill() }
    }

    private func notices(minutes: Int, new: Bool) { Task { denied = !(await store.setNotices(minutes: minutes, new: new)) } }
    /// News from the server only enters the fields nobody is editing.
    private func fill() {
        guard let b = store.business else { return }
        let fresh = Fields(name: b.name, phone: b.phone, contactEmail: b.contactEmail, address: b.address, locale: b.locale, timezone: b.timezone)
        for field in [\Fields.name, \.phone, \.contactEmail, \.address, \.locale, \.timezone] where patch[keyPath: field] == base[keyPath: field] { patch[keyPath: field] = fresh[keyPath: field] }
        base = fresh
    }
}
