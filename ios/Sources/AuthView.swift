import SwiftUI

struct AuthView: View {
    @Environment(Store.self) private var store
    @State private var creating = false
    @State private var area = Area.barber
    @State private var businessName = ""
    @State private var email = ""
    @State private var password = ""
    @State private var action = Action()

    private var valid: Bool {
        email.contains("@") && !password.isEmpty && (!creating || (password.count >= 8 && businessName.trimmingCharacters(in: .whitespaces).count >= 2))
    }

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            Form {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        Image(.logo).resizable().frame(width: 72, height: 72).accessibilityHidden(true)
                        Text("DailyWorkPlan").font(.largeTitle.bold())
                        Text(store.t(.tagline)).foregroundStyle(.secondary)
                    }
                    .listRowBackground(Color.clear).listRowInsets(EdgeInsets(top: 8, leading: 16, bottom: 0, trailing: 16))
                }
                if creating {
                    Section {
                        Picker(store.t(.area), selection: $area) {
                            ForEach(Area.allCases) { Text(store.t(Copy.Key(rawValue: $0.rawValue)!)).tag($0) }
                        }
                        TextField(store.t(.businessName), text: $businessName).textContentType(.organizationName)
                    }
                }
                Section {
                    TextField(store.t(.email), text: $email)
                        .keyboardType(.emailAddress).textContentType(.username).textInputAutocapitalization(.never).autocorrectionDisabled()
                    SecureField(store.t(.password), text: $password).textContentType(creating ? .newPassword : .password)
                } footer: {
                    if creating { Text(store.t(.passwordHint)) }
                }
                Section {
                    ErrorRow(code: action.error ?? (store.expired ? "signed_out" : nil))
                    Button(action: submit) {
                        Text(store.t(creating ? .signup : .login)).fontWeight(.semibold).frame(maxWidth: .infinity, minHeight: 32)
                    }
                    .buttonStyle(.borderedProminent).disabled(!valid || action.busy).accessibilityIdentifier("submit")
                    .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
                }
                if creating, let url = API.baseURL?.appending(path: "privacy") {
                    Section { Link(store.t(.privacy), destination: url) } footer: { Text(store.t(.signupPrivacy)) }
                }
                if !creating, let url = API.baseURL?.appending(path: "forgot") {
                    Section { Link(store.t(.forgot), destination: url) }
                }
                Section {
                    Button(store.t(.tryDemo)) { Task { await store.startDemo() } }.accessibilityIdentifier("tryDemo")
                } footer: { Text(store.t(.tryDemoText)) }
                Section {
                    Button(store.t(creating ? .haveAccount : .noAccount)) { creating.toggle(); action.error = nil }.accessibilityIdentifier("switchMode")
                    Picker(store.t(.language), selection: $store.lang) { ForEach(Lang.allCases, id: \.self) { Text($0.name).tag($0) } }
                }
            }
        }
    }

    private func submit() {
        let mail = email.trimmingCharacters(in: .whitespaces)
        let input = creating
            ? Store.SignIn(email: mail, password: password, businessName: businessName, area: area.rawValue, locale: store.lang.rawValue, timezone: TimeZone.current.identifier)
            : Store.SignIn(email: mail, password: password)
        let creating = creating
        action.run { try await store.signIn(input, creating: creating) }
    }
}
