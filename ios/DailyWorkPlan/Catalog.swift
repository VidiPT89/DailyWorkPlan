import Foundation

struct ServiceItem: Identifiable, Hashable {
    let id: String
    let namePt: String
    let nameEn: String
    let minutes: Int
    let priceCents: Int
}

struct BusinessItem: Identifiable, Hashable {
    let id: String
    let name: String
    let placePt: String
    let placeEn: String
    let taglinePt: String
    let taglineEn: String
    let services: [ServiceItem]
}

enum Catalog {
    static let businesses: [BusinessItem] = [
        BusinessItem(
            id: "farol", name: "Barbearia Farol",
            placePt: "Cascais centro", placeEn: "Cascais centre",
            taglinePt: "Corte clássico, barba ao detalhe, hora marcada.",
            taglineEn: "Classic cuts, careful beards, time kept.",
            services: [
                ServiceItem(id: "farol-corte", namePt: "Corte clássico", nameEn: "Classic cut", minutes: 30, priceCents: 1800),
                ServiceItem(id: "farol-barba", namePt: "Barba e toalha quente", nameEn: "Beard and hot towel", minutes: 30, priceCents: 1500),
                ServiceItem(id: "farol-completo", namePt: "Corte e barba", nameEn: "Cut and beard", minutes: 60, priceCents: 3000),
            ]
        ),
        BusinessItem(
            id: "olival", name: "Atelier Olival",
            placePt: "Estoril", placeEn: "Estoril",
            taglinePt: "Pele, mãos e um ritmo calmo.",
            taglineEn: "Skin, hands and an unhurried pace.",
            services: [
                ServiceItem(id: "olival-rosto", namePt: "Limpeza de pele", nameEn: "Facial cleanse", minutes: 60, priceCents: 4500),
                ServiceItem(id: "olival-maos", namePt: "Manicure", nameEn: "Manicure", minutes: 45, priceCents: 2500),
            ]
        ),
        BusinessItem(
            id: "passo", name: "Clínica Passo",
            placePt: "Parede", placeEn: "Parede",
            taglinePt: "Avaliação, tratamento e regresso ao movimento.",
            taglineEn: "Assess, treat, and get moving again.",
            services: [
                ServiceItem(id: "passo-avaliacao", namePt: "Avaliação inicial", nameEn: "First assessment", minutes: 45, priceCents: 5000),
                ServiceItem(id: "passo-sessao", namePt: "Sessão de tratamento", nameEn: "Treatment session", minutes: 45, priceCents: 4200),
            ]
        ),
        BusinessItem(
            id: "contas", name: "Casa das Contas",
            placePt: "São João do Estoril", placeEn: "São João do Estoril",
            taglinePt: "Matemática e português, com hora certa.",
            taglineEn: "Maths and Portuguese, on the hour.",
            services: [
                ServiceItem(id: "contas-mat", namePt: "Matemática, 50 min", nameEn: "Maths, 50 min", minutes: 50, priceCents: 2200),
                ServiceItem(id: "contas-port", namePt: "Português, 50 min", nameEn: "Portuguese, 50 min", minutes: 50, priceCents: 2200),
            ]
        ),
        BusinessItem(
            id: "mare", name: "Estúdio Maré",
            placePt: "Guincho", placeEn: "Guincho",
            taglinePt: "Yoga e pilates com o Atlântico ao fundo.",
            taglineEn: "Yoga and pilates with the Atlantic behind the room.",
            services: [
                ServiceItem(id: "mare-yoga", namePt: "Yoga ao amanhecer", nameEn: "Sunrise yoga", minutes: 60, priceCents: 1600),
                ServiceItem(id: "mare-pilates", namePt: "Pilates", nameEn: "Pilates", minutes: 50, priceCents: 1800),
            ]
        ),
    ]
}

struct LocalBooking: Identifiable, Codable, Hashable {
    var id: String
    var businessName: String
    var serviceName: String
    var startsAt: Date
    var customerName: String
    var customerEmail: String
    var cancelled: Bool
}

final class BookingStore: ObservableObject {
    @Published var bookings: [LocalBooking] = []

    init() {
        if let data = UserDefaults.standard.data(forKey: "dwp.bookings"),
           let decoded = try? JSONDecoder().decode([LocalBooking].self, from: data) {
            bookings = decoded
        }
    }

    func add(_ booking: LocalBooking) {
        bookings.insert(booking, at: 0)
        persist()
    }

    func cancel(_ id: String) {
        bookings = bookings.map { item in
            var copy = item
            if copy.id == id { copy.cancelled = true }
            return copy
        }
        persist()
    }

    private func persist() {
        if let data = try? JSONEncoder().encode(bookings) {
            UserDefaults.standard.set(data, forKey: "dwp.bookings")
        }
    }
}
