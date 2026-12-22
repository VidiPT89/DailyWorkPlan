import ContactsUI
import SwiftUI
import UniformTypeIdentifiers

struct ClientsView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var scene
    @State private var query = ""
    @State private var found: Customers?
    @State private var error: String?
    /// Goes up when a client is deleted, so the list is read again.
    @State private var round = 0
    @State private var picking = false
    @State private var added: Int?

    var body: some View {
        NavigationStack {
            List {
                ErrorRow(code: error)
                ForEach(found?.customers ?? [], id: \.self) { c in
                    NavigationLink { ClientView(client: c) { round += 1 } } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(c.name).fontWeight(.semibold)
                            Text([c.bookings == 1 ? store.t(.bookingsOne) : String(format: store.t(.bookingsMany), c.bookings), c.phone].filter { !$0.isEmpty }.joined(separator: " · ")).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                }
                if found?.more == true { Text(store.t(.moreClients)).font(.footnote).foregroundStyle(.secondary) }
            }
            .overlay {
                if found == nil && error == nil { ProgressView() }
                if found?.customers.isEmpty == true { ContentUnavailableView(store.t(query.isEmpty ? .noClientsYet : .noClients), systemImage: "person.2") }
            }
            .navigationTitle(store.t(.clients))
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: store.t(.findClient))
            .autocorrectionDisabled().textInputAutocapitalization(.never)
            .refreshable { await load() }
            .toolbar { Button(store.t(.importContacts), systemImage: "person.crop.circle.badge.plus") { picking = true }.accessibilityIdentifier("importContacts") }
            .background { ContactPicker(shown: $picking) { list in Task { await add(list) } } }
            .alert(String(format: store.t(.importDone), added ?? 0), isPresented: Binding { added != nil } set: { if !$0 { added = nil } }) { Button(store.t(.close)) {} } message: { Text(store.t(.importRights)) }
        }
        .task(id: "\(query)|\(round)|\(scene == .active)") {
            guard scene == .active else { return }
            // Waits for a pause in the typing.
            if !query.isEmpty { try? await Task.sleep(for: .milliseconds(250)) }
            if !Task.isCancelled { await load() }
        }
    }
    private func add(_ list: [Customer]) async {
        do {
            added = try await store.importCustomers(list)
            round += 1
        } catch let e as APIError { error = e.code } catch {}
    }
    private func load() async {
        let asked = query
        do {
            let list = try await store.findCustomers(asked.trimmingCharacters(in: .whitespaces))
            if asked == query { (found, error) = (list, nil) }
        } catch let e as APIError { error = e.code } catch {}
    }
}

private struct ClientView: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let client: Customer
    let onErased: () -> Void
    @State private var detail: CustomerDetail?
    @State private var note = ""
    @FocusState private var writing: Bool
    @State private var erasing = false
    @State private var file: JSONFile?
    @State private var saving = false
    @State private var action = Action()

    var body: some View {
        Form {
            ErrorRow(code: action.error)
            if !client.phone.isEmpty || !client.email.isEmpty {
                Section {
                    if !client.phone.isEmpty, let url = URL(string: "tel:" + client.phone.filter { $0.isNumber || $0 == "+" }) { Link(destination: url) { Label(client.phone, systemImage: "phone") } }
                    if let url = whatsapp(client.phone, timeZone: store.business?.timezone ?? "") { Link(destination: url) { Label("WhatsApp", systemImage: "message") } }
                    if !client.email.isEmpty, let url = URL(string: "mailto:" + client.email) { Link(destination: url) { Label(client.email, systemImage: "envelope") } }
                }
            }
            if let detail {
                Section {
                    TextField(store.t(.privateNote), text: $note, axis: .vertical).lineLimit(2...6).focused($writing).accessibilityIdentifier("note")
                    Button(store.t(note == detail.note && !note.isEmpty ? .saved : .save)) {
                        // The keyboard covers the tabs.
                        writing = false
                        let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
                        action.run { try await store.saveNote(text, for: client); self.detail?.note = text; note = text }
                    }
                    .disabled(note == detail.note || note.count > 1000 || action.busy).accessibilityIdentifier("saveNote")
                } header: { Text(store.t(.privateNote)) } footer: { Text(store.t(.privateNoteHint)) }
                let missed = detail.bookings.filter { $0.status == .no_show }.count
                Section(store.t(.history) + (missed > 0 ? " · \(store.t(.noShows)): \(missed)" : "")) {
                    if detail.bookings.isEmpty { Text(String(format: store.t(.bookingsMany), 0)).foregroundStyle(.secondary) }
                    ForEach(detail.bookings) { b in
                        HStack(alignment: .firstTextBaseline) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(b.serviceName)
                                Text("\(when(b.startsAt)) · \(store.t(Copy.Key(rawValue: b.status.rawValue)!))").font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            if b.priceCents > 0 { Text(money(b.priceCents, store.lang)).monospacedDigit() }
                        }
                    }
                }
                Section {
                    Button(store.t(.exportData), systemImage: "square.and.arrow.up") { action.run { file = JSONFile(data: try await store.export(client)); saving = true } }
                    Button(store.t(.eraseData), systemImage: "trash", role: .destructive) { erasing = true }
                } footer: { Text(store.t(.clientDataText)) }
                .disabled(action.busy)
            } else if action.error == nil { ProgressView().frame(maxWidth: .infinity) }
        }
        .scrollDismissesKeyboard(.interactively)
        .navigationTitle(client.name).navigationBarTitleDisplayMode(.inline)
        .task {
            guard detail == nil else { return }
            do { let d = try await store.detail(client); (detail, note) = (d, d.note) } catch let e as APIError { action.error = e.code } catch {}
        }
        .fileExporter(isPresented: $saving, document: file, contentType: .json, defaultFilename: "client-data") { _ in }
        .alert(client.name, isPresented: $erasing) {
            Button(store.t(.eraseData), role: .destructive) { action.run { try await store.erase(client); onErased(); dismiss() } }
            Button(store.t(.cancel), role: .cancel) {}
        } message: { Text(store.t(.confirmErase)) }
    }
    private func when(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(locale: store.lang.locale, calendar: store.days.calendar, timeZone: store.days.calendar.timeZone).day().month(.abbreviated).year().hour().minute())
    }
}

/// The list of contacts belongs to iOS. The app only gets the people who are chosen, so it asks for no permission.
private struct ContactPicker: UIViewControllerRepresentable {
    @Binding var shown: Bool
    let onPick: ([Customer]) -> Void

    func makeCoordinator() -> Coordinator { Coordinator() }
    func makeUIViewController(context: Context) -> UIViewController { UIViewController() }
    func updateUIViewController(_ host: UIViewController, context: Context) {
        context.coordinator.parent = self
        guard shown, host.presentedViewController == nil else { return }
        let picker = CNContactPickerViewController()
        picker.delegate = context.coordinator
        host.present(picker, animated: true)
    }

    @MainActor final class Coordinator: NSObject, @preconcurrency CNContactPickerDelegate {
        var parent: ContactPicker?
        func contactPickerDidCancel(_ picker: CNContactPickerViewController) { parent?.shown = false }
        func contactPicker(_ picker: CNContactPickerViewController, didSelect contacts: [CNContact]) {
            parent?.shown = false
            let list = contacts.compactMap { c -> Customer? in
                let name = CNContactFormatter.string(from: c, style: .fullName) ?? c.organizationName
                guard !name.isEmpty else { return nil }
                return Customer(name: String(name.prefix(80)), email: (c.emailAddresses.first?.value as String?)?.lowercased() ?? "", phone: String((c.phoneNumbers.first?.value.stringValue ?? "").prefix(40)), bookings: 0)
            }
            if !list.isEmpty { parent?.onPick(list) }
        }
    }
}

struct JSONFile: FileDocument {
    static let readableContentTypes = [UTType.json]
    let data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws { data = configuration.file.regularFileContents ?? Data() }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: data) }
}
