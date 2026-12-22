import SwiftUI

struct TeamView: View {
    @Environment(Store.self) private var store
    @State private var editing: Staff?
    @State private var adding = false

    var body: some View {
        List {
            Section {
                ForEach(store.team) { p in
                    Button { editing = p } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(p.name).fontWeight(.semibold)
                            Text(store.t(p.hours == nil ? .businessHours : .ownHours) + (p.active ? "" : " · " + store.t(.notOnline))).font(.subheadline).foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            } footer: { Text(store.t(.teamText)) }
        }
        .navigationTitle(store.t(.team))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button(store.t(.addPerson), systemImage: "plus") { adding = true } } }
        .sheet(item: $editing) { PersonSheet(person: $0) }
        .sheet(isPresented: $adding) { PersonSheet(person: nil) }
    }
}

private struct PersonSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let person: Staff?
    @State private var name: String
    @State private var active: Bool
    @State private var skips: Set<String>
    @State private var ownHours: Bool
    @State private var hours: [OpenHours]
    @State private var removing = false
    @State private var action = Action()

    init(person: Staff?) {
        self.person = person
        _name = State(initialValue: person?.name ?? "")
        _active = State(initialValue: person?.active ?? true)
        _skips = State(initialValue: Set(person?.skips ?? []))
        _ownHours = State(initialValue: person?.hours != nil)
        _hours = State(initialValue: person?.hours ?? [])
    }

    var body: some View {
        NavigationStack {
            Form {
                ErrorRow(code: action.error)
                Section {
                    TextField(store.t(.name), text: $name).textContentType(.name).accessibilityIdentifier("personName")
                    Toggle(store.t(.takesOnline), isOn: $active)
                }
                if !store.services.isEmpty {
                    Section(store.t(.doesServices)) {
                        ForEach(store.services) { s in
                            Toggle(s.name, isOn: Binding { !skips.contains(s.id) } set: { if $0 { skips.remove(s.id) } else { skips.insert(s.id) } })
                        }
                    }
                }
                Section(store.t(.hours)) {
                    Picker(store.t(.hours), selection: $ownHours) {
                        Text(store.t(.businessHours)).tag(false)
                        Text(store.t(.ownHours)).tag(true)
                    }
                    .pickerStyle(.inline).labelsHidden()
                }
                if ownHours { WeekFields(hours: $hours) }
                if person != nil, store.team.count > 1 { Button(store.t(.remove), role: .destructive) { removing = true }.disabled(action.busy) }
            }
            .navigationTitle(person?.name ?? store.t(.addPerson)).navigationBarTitleDisplayMode(.inline)
            .onChange(of: ownHours) { if ownHours && hours.isEmpty { hours = store.hours } }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(store.t(.cancel)) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(store.t(.save), action: save).disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || name.count > 80 || action.busy).accessibilityIdentifier("savePerson")
                }
            }
            .alert(store.t(.confirmRemovePerson), isPresented: $removing) {
                Button(store.t(.remove), role: .destructive) { action.run { try await store.removeStaff(person!.id); dismiss() } }
                Button(store.t(.cancel), role: .cancel) {}
            }
        }
    }

    private func save() {
        let input = Store.StaffInput(name: name, active: active, skips: Array(skips), hours: ownHours ? hours : nil)
        action.run {
            guard hoursAreValid(input.hours ?? []) else { throw APIError(code: "overlap") }
            try await store.save(input, id: person?.id)
            dismiss()
        }
    }
}
