import SwiftUI

struct ServicesView: View {
    @Environment(Store.self) private var store
    @State private var editing: Service?
    @State private var adding = false

    var body: some View {
        List(store.services) { service in
            Button { editing = service } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(service.name).fontWeight(.semibold)
                        Text("\(service.durationMinutes) \(store.t(.minutes))" + (service.active ? "" : " · " + store.t(.hidden))).font(.subheadline).foregroundStyle(.secondary)
                    }
                    Spacer()
                    Text(service.priceCents > 0 ? money(service.priceCents, store.lang) : store.t(.free)).monospacedDigit().foregroundStyle(service.priceCents > 0 ? .primary : .secondary)
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
        .overlay { if store.services.isEmpty { ContentUnavailableView(store.t(.noServices), systemImage: "list.bullet") } }
        .navigationTitle(store.t(.services))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button(store.t(.addService), systemImage: "plus") { adding = true } } }
        .sheet(item: $editing) { ServiceSheet(service: $0) }
        .sheet(isPresented: $adding) { ServiceSheet(service: nil) }
    }
}

private struct ServiceSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let service: Service?
    @State private var name: String
    @State private var minutes: Int
    @State private var price: Decimal
    @State private var active: Bool
    @State private var removing = false
    @State private var action = Action()

    init(service: Service?) {
        self.service = service
        _name = State(initialValue: service?.name ?? "")
        _minutes = State(initialValue: service?.durationMinutes ?? 30)
        _price = State(initialValue: Decimal(service?.priceCents ?? 0) / 100)
        _active = State(initialValue: service?.active ?? true)
    }

    var body: some View {
        NavigationStack {
            Form {
                ErrorRow(code: action.error)
                Section {
                    TextField(store.t(.name), text: $name)
                    Stepper("\(store.t(.duration)): \(minutes) \(store.t(.minutes))", value: $minutes, in: 5...720, step: 5)
                    LabeledContent(store.t(.price)) {
                        TextField(store.t(.price), value: $price, format: .number.precision(.fractionLength(0...2))).keyboardType(.decimalPad).multilineTextAlignment(.trailing)
                    }
                    Toggle(store.t(.visible), isOn: $active)
                }
                if service != nil { Button(store.t(.remove), role: .destructive) { removing = true } }
            }
            .navigationTitle(service?.name ?? store.t(.addService)).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(store.t(.cancel)) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(store.t(.save)) {
                        let cents = NSDecimalNumber(decimal: price * 100).rounding(accordingToBehavior: nil).intValue
                        let input = Store.ServiceInput(name: name, durationMinutes: minutes, priceCents: cents, active: active)
                        action.run { try await store.save(input, id: service?.id); dismiss() }
                    }
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || price < 0 || price > 10_000 || action.busy)
                }
            }
            .alert(store.t(.confirmRemove), isPresented: $removing) {
                Button(store.t(.remove), role: .destructive) { action.run { try await store.removeService(service!.id); dismiss() } }
                Button(store.t(.cancel), role: .cancel) {}
            }
        }
    }
}
