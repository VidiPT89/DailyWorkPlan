import SwiftUI

enum AppLanguage: String, CaseIterable, Identifiable {
    case pt
    case en
    var id: String { rawValue }
}

enum Appearance: String, CaseIterable, Identifiable {
    case light
    case dark
    case system
    var id: String { rawValue }
}

final class AppSettings: ObservableObject {
    @Published var language: AppLanguage {
        didSet { UserDefaults.standard.set(language.rawValue, forKey: "dwp.language") }
    }
    @Published var appearance: Appearance {
        didSet { UserDefaults.standard.set(appearance.rawValue, forKey: "dwp.appearance") }
    }

    init() {
        let storedLanguage = UserDefaults.standard.string(forKey: "dwp.language") ?? "pt"
        let storedAppearance = UserDefaults.standard.string(forKey: "dwp.appearance") ?? "system"
        language = AppLanguage(rawValue: storedLanguage) ?? .pt
        appearance = Appearance(rawValue: storedAppearance) ?? .system
    }

    var colorScheme: ColorScheme? {
        switch appearance {
        case .light: return .light
        case .dark: return .dark
        case .system: return nil
        }
    }

    func t(_ key: CopyKey) -> String {
        Copy.text(key, language: language)
    }
}
