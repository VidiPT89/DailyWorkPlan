import Foundation

enum CopyKey: String {
    case appName, tagline, developedBy, home, bookings, settings
    case heroTitle, heroLead, sampleNote, book, minutes
    case language, languagePt, languageEn, appearance, light, dark, system
    case settingsLead, name, email, confirm, confirmed, pickDay, openTimes
    case myBookings, lookup, empty, cancel, cancelled
}

enum Copy {
    static func text(_ key: CopyKey, language: AppLanguage) -> String {
        let table = language == .pt ? pt : en
        return table[key] ?? key.rawValue
    }

    private static let pt: [CopyKey: String] = [
        .appName: "DailyWorkPlan",
        .tagline: "Marcações online para negócios locais em Cascais.",
        .developedBy: "Developed by David Arsénio Martins",
        .home: "Início",
        .bookings: "Marcações",
        .settings: "Definições",
        .heroTitle: "A hora certa, no sítio certo.",
        .heroLead: "Barbeiros, esteticistas, fisioterapeutas, explicadores e estúdios em Cascais.",
        .sampleNote: "Os negócios desta demonstração são exemplos.",
        .book: "Marcar",
        .minutes: "min",
        .language: "Idioma",
        .languagePt: "Português (PT-PT)",
        .languageEn: "English",
        .appearance: "Aparência",
        .light: "Claro",
        .dark: "Escuro",
        .system: "Sistema",
        .settingsLead: "Idioma e aparência ficam guardados neste iPhone.",
        .name: "Nome",
        .email: "Email",
        .confirm: "Confirmar marcação",
        .confirmed: "Marcação confirmada",
        .pickDay: "Escolha o dia",
        .openTimes: "Horas livres",
        .myBookings: "As minhas marcações",
        .lookup: "Procurar",
        .empty: "Ainda não há marcações.",
        .cancel: "Cancelar",
        .cancelled: "Cancelada",
    ]

    private static let en: [CopyKey: String] = [
        .appName: "DailyWorkPlan",
        .tagline: "Online booking for local businesses in Cascais.",
        .developedBy: "Developed by David Arsénio Martins",
        .home: "Home",
        .bookings: "Bookings",
        .settings: "Settings",
        .heroTitle: "The right hour, in the right place.",
        .heroLead: "Barbers, beauty therapists, physiotherapists, tutors and studios in Cascais.",
        .sampleNote: "The businesses in this demo are samples.",
        .book: "Book",
        .minutes: "min",
        .language: "Language",
        .languagePt: "Português (PT-PT)",
        .languageEn: "English",
        .appearance: "Appearance",
        .light: "Light",
        .dark: "Dark",
        .system: "System",
        .settingsLead: "Language and appearance stay on this iPhone.",
        .name: "Name",
        .email: "Email",
        .confirm: "Confirm booking",
        .confirmed: "Booking confirmed",
        .pickDay: "Choose the day",
        .openTimes: "Open times",
        .myBookings: "My bookings",
        .lookup: "Look up",
        .empty: "No bookings yet.",
        .cancel: "Cancel",
        .cancelled: "Cancelled",
    ]
}
