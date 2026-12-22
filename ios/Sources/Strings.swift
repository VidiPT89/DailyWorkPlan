import Foundation

enum Lang: String, CaseIterable, Sendable {
    case en, pt
    var locale: Locale { Locale(identifier: self == .pt ? "pt_PT" : "en_GB") }
    var name: String { self == .pt ? "Português" : "English" }
}

func money(_ cents: Int, _ lang: Lang) -> String {
    (Decimal(cents) / 100).formatted(.currency(code: "EUR").precision(.fractionLength(cents % 100 == 0 ? 0 : 2)).locale(lang.locale))
}

/// Language is chosen inside the app, so texts are not tied to the system language.
enum Copy {
    enum Key: String, CaseIterable, Sendable {
        case tagline, login, signup, haveAccount, noAccount, email, password, passwordHint, businessName, area
        case barber, beauty, tutoring, other
        case agenda, services, hours, settings, today, day
        case newBooking, blockTime, emptyDay, closedDay, bookingsOne, bookingsMany
        case client, student, time, until, phone, note, optional, save, add, close, cancel, blocked, unblock
        case markDone, noShow, cancelBooking, confirmCancel, confirmCancelNoEmail, reopen, move, online, manual, confirmed, done, no_show, cancelled
        case name, duration, price, addService, remove, confirmRemove, visible, hidden, free, noServices, minutes
        case hoursText, addPeriod, closed, saved, yourLink, share, open, business, address, emailLanguage, language, appearance, system, light, dark
        case account, logout, deleteAccount, deleteText, retry
        case page, pageText, colour, cover, logo, gallery, galleryHint, about, aboutHint
        case choosePhoto, replacePhoto, addPhotos, uploading, moveFirst, photo, c_green, c_blue, c_navy
        case c_plum, c_rose, c_brick, c_ochre, c_ink, rules, rulesText, minNotice, cancelNotice
        case buffer, maxDays, noLimit, before, daysUnit, timeOff, timeOffText, closeHolidays, addTimeOff
        case from, noTimeOff, conflicts, dayOff, clientDataText, findClient, noClients
        case exportData, eraseData, confirmErase, erased, privacy, tryDemo, tryDemoText, demoBanner, leaveDemo
        case clients, summary, team, studio, noClientsYet, history, privateNote, privateNoteHint
        case teamText, addPerson, person, everyone, takesOnline, notOnline, doesServices, businessHours
        case ownHours, confirmRemovePerson, leftTeam, nextUp, previousWeek, nextWeek, last7, last30
        case last90, period, valueOfBookings, valueHint, occupancy, noShows, next7, perDay
        case perWeek, topServices, byPerson, noStats, reminders, reminderDay, reminderHour, forgot
        case changePassword, qr, qrText, shareQR, aboutApp, version, e_staff_has_bookings
        case e_last_staff, e_team_full
        case several, servicesMany, moveTitle, moveEmails, dragHint, offline, notices, noticeBefore, noticeNew, never, noticesDenied, noticesText, newOnline
        case `repeat`, repeatNo, repeat1, repeat2, repeat4, repeatTimes, repeats, repeatDone, cancelOnlyThis, cancelFollowing, whatsappReminder, importContacts, importDone, importRights
        case change, c_petrol, rebookEmail, rebookText, contactEmail, contactHint, timezone, noContact, moreClients, signupPrivacy
        case e_image_invalid, e_image_too_big, e_gallery_full, e_has_upcoming
        case e_invalid, e_email_taken, e_wrong_login, e_wrong_password, e_slot_taken, e_too_many, e_try_again, e_signed_out, e_not_found, e_network, e_server, e_overlap
    }

    static func of(_ key: Key, _ lang: Lang) -> String {
        guard let pair = table[key] else { return key.rawValue }
        return lang == .pt ? pair.1 : pair.0
    }
    static func error(_ code: String) -> Key { Key(rawValue: "e_" + code) ?? .e_server }

    static let table: [Key: (String, String)] = [
        .tagline: ("Bookings and clients, day by day.", "Marcações e clientes, dia a dia."),
        .login: ("Log in", "Entrar"), .signup: ("Create account", "Criar conta"),
        .haveAccount: ("I already have an account", "Já tenho conta"), .noAccount: ("Create an account", "Criar uma conta"),
        .email: ("Email", "Email"), .password: ("Password", "Palavra-passe"), .passwordHint: ("At least 8 characters", "Pelo menos 8 caracteres"),
        .businessName: ("Business name", "Nome do negócio"), .area: ("Line of work", "Área de trabalho"),
        .barber: ("Barber", "Barbeiro"), .beauty: ("Beauty", "Estética"), .tutoring: ("Tutoring", "Explicações"), .other: ("Other", "Outra área"),
        .agenda: ("Agenda", "Agenda"), .services: ("Services", "Serviços"), .hours: ("Hours", "Horário"), .settings: ("Settings", "Definições"),
        .today: ("Today", "Hoje"), .day: ("Day", "Dia"),
        .newBooking: ("New booking", "Nova marcação"), .blockTime: ("Block time", "Bloquear tempo"),
        .emptyDay: ("Nothing booked for this day.", "Sem marcações neste dia."), .closedDay: ("You are closed on this day.", "Estás fechado neste dia."),
        .bookingsOne: ("1 booking", "1 marcação"), .bookingsMany: ("%d bookings", "%d marcações"),
        .client: ("Client", "Cliente"), .student: ("Student", "Aluno"), .time: ("Time", "Hora"), .until: ("Until", "Até"),
        .phone: ("Phone", "Telefone"), .note: ("Note", "Nota"), .optional: ("optional", "opcional"), .save: ("Save", "Guardar"), .add: ("Add", "Adicionar"),
        .close: ("Close", "Fechar"), .cancel: ("Cancel", "Cancelar"), .blocked: ("Blocked", "Bloqueado"), .unblock: ("Remove block", "Retirar bloqueio"),
        .markDone: ("Mark as done", "Marcar como feita"), .noShow: ("Did not come", "Não apareceu"), .cancelBooking: ("Cancel booking", "Cancelar marcação"),
        .confirmCancel: ("Cancel this booking? The client gets an email.", "Cancelar esta marcação? O cliente recebe um email."),
        .confirmCancelNoEmail: ("Cancel this booking?", "Cancelar esta marcação?"),
        .reopen: ("Set as confirmed", "Voltar a confirmada"), .move: ("Move booking", "Mudar a hora"),
        .online: ("Booked online", "Marcada online"), .manual: ("Added by you", "Adicionada por ti"),
        .confirmed: ("Confirmed", "Confirmada"), .done: ("Done", "Feita"), .no_show: ("Did not come", "Não apareceu"), .cancelled: ("Cancelled", "Cancelada"),
        .name: ("Name", "Nome"), .duration: ("Duration", "Duração"), .price: ("Price (€)", "Preço (€)"), .addService: ("Add service", "Adicionar serviço"),
        .remove: ("Remove", "Remover"), .confirmRemove: ("Remove this service? Existing bookings stay.", "Remover este serviço? As marcações existentes mantêm-se."),
        .visible: ("Clients can book this", "Os clientes podem marcar"), .hidden: ("Hidden", "Escondido"), .free: ("Price on request", "Preço sob consulta"),
        .noServices: ("Add a service so clients can book.", "Adiciona um serviço para os clientes poderem marcar."), .minutes: ("min", "min"),
        .hoursText: ("Clients can only book inside these hours.", "Os clientes só podem marcar dentro deste horário."),
        .addPeriod: ("Add period", "Adicionar período"), .closed: ("Closed", "Fechado"), .saved: ("Saved", "Guardado"),
        .yourLink: ("Your booking page", "A tua página de marcações"), .share: ("Share link", "Partilhar link"), .open: ("Open page", "Abrir página"),
        .business: ("Business", "Negócio"), .address: ("Address", "Morada"), .emailLanguage: ("Page and email language", "Idioma da página e emails"),
        .language: ("Language", "Idioma"), .appearance: ("Appearance", "Aparência"), .system: ("System", "Sistema"), .light: ("Light", "Claro"), .dark: ("Dark", "Escuro"),
        .account: ("Account", "Conta"), .logout: ("Log out", "Sair"), .deleteAccount: ("Delete account", "Eliminar conta"),
        .deleteText: ("Deletes your page, services and all bookings. This cannot be undone.", "Elimina a tua página, os serviços e todas as marcações. Não dá para voltar atrás."),
        .retry: ("Try again", "Tentar outra vez"),
        .e_invalid: ("Check the details and try again.", "Verifica os dados e tenta outra vez."),
        .e_email_taken: ("There is already an account with this email.", "Já existe uma conta com este email."),
        .e_wrong_login: ("Email or password is wrong.", "O email ou a palavra-passe estão errados."), .e_wrong_password: ("The password is wrong.", "A palavra-passe está errada."),
        .e_slot_taken: ("That time is already taken. Choose another.", "Essa hora já está ocupada. Escolhe outra."),
        .e_too_many: ("Too many attempts. Wait a few minutes.", "Demasiadas tentativas. Espera alguns minutos."),
        .e_signed_out: ("Your session ended. Log in again.", "A sessão terminou. Entra outra vez."), .e_not_found: ("This no longer exists. Refresh.", "Isto já não existe. Atualiza."),
        .e_try_again: ("That did not work this time. Try again.", "Desta vez não deu. Tenta outra vez."),
        .e_network: ("No connection. Try again.", "Sem ligação. Tenta outra vez."), .e_server: ("Something failed on our side. Try again.", "Algo falhou do nosso lado. Tenta outra vez."),
        .e_overlap: ("These hours overlap or end before they start.", "Há períodos sobrepostos ou que acabam antes de começar."),
        .page: ("Page", "Página"),
        .pageText: ("This is what clients see when they open your link.", "É isto que os clientes veem quando abrem o teu link."),
        .colour: ("Colour", "Cor"),
        .cover: ("Cover photo", "Foto de capa"),
        .logo: ("Logo", "Logótipo"),
        .gallery: ("Gallery", "Galeria"),
        .galleryHint: ("Your space and your work. Up to 24 photos.", "O teu espaço e o teu trabalho. Até 24 fotografias."),
        .about: ("About", "Sobre"),
        .aboutHint: ("What you do and what makes your place different.", "O que fazes e o que torna o teu espaço diferente."),
        .choosePhoto: ("Choose photo", "Escolher foto"),
        .replacePhoto: ("Replace photo", "Trocar foto"),
        .addPhotos: ("Add photos", "Adicionar fotos"),
        .uploading: ("Uploading…", "A enviar…"),
        .moveFirst: ("Move to the start", "Mover para o início"),
        .photo: ("Photo", "Fotografia"),
        .c_petrol: ("Petrol", "Petróleo"),
        .c_green: ("Green", "Verde"),
        .c_blue: ("Blue", "Azul"),
        .c_navy: ("Navy", "Azul-escuro"),
        .c_plum: ("Plum", "Ameixa"),
        .c_rose: ("Rose", "Rosa"),
        .c_brick: ("Brick", "Tijolo"),
        .c_ochre: ("Ochre", "Ocre"),
        .c_ink: ("Black", "Preto"),
        .rules: ("Online booking rules", "Regras das marcações online"),
        .rulesText: ("They only apply to clients. You can always book by hand.", "Só se aplicam aos clientes. Tu podes marcar sempre à mão."),
        .minNotice: ("Book at least", "Marcar com pelo menos"),
        .cancelNotice: ("Change or cancel until", "Mudar ou cancelar até"),
        .buffer: ("Time between bookings", "Tempo entre marcações"),
        .maxDays: ("Book up to", "Marcar até"),
        .noLimit: ("No limit", "Sem limite"),
        .before: ("before", "antes"),
        .daysUnit: ("days", "dias"),
        .timeOff: ("Days off and holidays", "Folgas, férias e feriados"),
        .timeOffText: ("Nobody can book online on these days.", "Ninguém pode marcar online nestes dias."),
        .closeHolidays: ("Close on Portuguese national holidays", "Fechar nos feriados nacionais"),
        .addTimeOff: ("Add days off", "Adicionar folga"),
        .from: ("From", "De"),
        .noTimeOff: ("No days off added.", "Sem folgas marcadas."),
        .conflicts: ("Bookings already made on those days stay in your agenda:", "As marcações que já tinhas nesses dias continuam na agenda:"),
        .dayOff: ("Day off.", "Dia de folga."),
        .clientDataText: ("If a client asks for their data or wants it deleted, find them here.", "Se um cliente pedir os seus dados ou quiser que os apagues, procura-o aqui."),
        .findClient: ("Name, email or phone", "Nome, email ou telefone"),
        .noClients: ("No client found.", "Nenhum cliente encontrado."),
        .exportData: ("Export data", "Exportar dados"),
        .eraseData: ("Delete data", "Apagar dados"),
        .confirmErase: ("Deletes the name, contacts, notes and emails. Past bookings stay in your history without a name. This cannot be undone.", "Apaga o nome, os contactos, as notas e os emails. As marcações passadas ficam no histórico sem nome. Não dá para voltar atrás."),
        .erased: ("Client removed", "Cliente removido"),
        .privacy: ("Privacy", "Privacidade"),
        .tryDemo: ("Try the demo", "Experimentar a demonstração"),
        .tryDemoText: ("See the app with an invented business. No account needed.", "Vê a app com um negócio inventado, sem criar conta."),
        .demoBanner: ("Demo. Nothing is saved.", "Demonstração. Nada é guardado."),
        .leaveDemo: ("Leave", "Sair"),
        .clients: ("Clients", "Clientes"),
        .summary: ("Summary", "Resumo"),
        .team: ("Team", "Equipa"),
        .studio: ("Studio", "Estúdio"),
        .noClientsYet: ("Your clients show up here after their first booking.", "Os teus clientes aparecem aqui depois da primeira marcação."),
        .history: ("Bookings", "Marcações"),
        .privateNote: ("Private note", "Nota privada"),
        .privateNoteHint: ("Only you see it. Do not write health information.", "Só tu a vês. Não escrevas informação de saúde."),
        .teamText: ("Each person has their own agenda. Clients choose who they want, or anyone who is free.", "Cada pessoa tem a sua agenda. Os clientes escolhem quem querem, ou quem estiver livre."),
        .addPerson: ("Add person", "Adicionar pessoa"),
        .person: ("Person", "Pessoa"),
        .everyone: ("Everyone", "Todos"),
        .takesOnline: ("Clients can book online", "Os clientes podem marcar online"),
        .notOnline: ("Not online", "Não aceita online"),
        .doesServices: ("Services this person does", "Serviços que esta pessoa faz"),
        .businessHours: ("Same hours as the business", "Horário do negócio"),
        .ownHours: ("Own hours", "Horário próprio"),
        .confirmRemovePerson: ("Remove this person? Past bookings stay in your history.", "Remover esta pessoa? As marcações passadas ficam no histórico."),
        .leftTeam: ("No longer in the team", "Já não está na equipa"),
        .nextUp: ("Next", "A seguir"),
        .previousWeek: ("Previous week", "Semana anterior"),
        .nextWeek: ("Next week", "Semana seguinte"),
        .last7: ("7 days", "7 dias"),
        .last30: ("30 days", "30 dias"),
        .last90: ("90 days", "90 dias"),
        .period: ("Period", "Período"),
        .valueOfBookings: ("Value of bookings", "Valor das marcações"),
        .valueHint: ("Prices of the services booked. Not an invoice total.", "Preços dos serviços marcados. Não é faturação."),
        .occupancy: ("Time booked", "Tempo ocupado"),
        .noShows: ("Did not come", "Faltas"),
        .next7: ("Next 7 days", "Próximos 7 dias"),
        .perDay: ("Bookings per day", "Marcações por dia"),
        .perWeek: ("Bookings per week", "Marcações por semana"),
        .topServices: ("Most booked services", "Serviços mais marcados"),
        .byPerson: ("By person", "Por pessoa"),
        .noStats: ("No bookings in this period yet.", "Ainda sem marcações neste período."),
        .reminders: ("Automatic emails", "Emails automáticos"),
        .reminderDay: ("The day before (24 hours)", "No dia anterior (24 horas)"),
        .repeat: ("Repeat", "Repetir"),
        .repeatNo: ("Does not repeat", "Não se repete"),
        .repeat1: ("Every week", "Todas as semanas"),
        .repeat2: ("Every 2 weeks", "De 2 em 2 semanas"),
        .repeat4: ("Every 4 weeks", "De 4 em 4 semanas"),
        .repeatTimes: ("How many times: %d", "Quantas vezes: %d"),
        .repeats: ("Repeats", "Repete-se"),
        .repeatDone: ("Added. These days were already taken or are days off, so they were left out:", "Adicionado. Estes dias já estavam ocupados ou são de folga, por isso ficaram de fora:"),
        .cancelOnlyThis: ("Cancel only this one", "Cancelar só esta"),
        .cancelFollowing: ("Cancel this and the ones after", "Cancelar esta e as seguintes"),
        .whatsappReminder: ("Remind on WhatsApp", "Lembrar por WhatsApp"),
        .importContacts: ("Import from Contacts", "Importar dos Contactos"),
        .importDone: ("New clients added: %d", "Clientes novos: %d"),
        .importRights: ("Only add people who are already your clients. They get no email.", "Junta só pessoas que já são tuas clientes. Não recebem nenhum email."),
        .rebookEmail: ("After the visit, with a link to book again", "Depois da visita, com um link para marcar outra vez"),
        .rebookText: ("The email after the visit only goes to clients who booked online and did not refuse it.", "O email depois da visita só vai para clientes que marcaram online e não o recusaram."),
        .reminderHour: ("One hour before", "Uma hora antes"),
        .forgot: ("Forgot your password?", "Esqueceste a palavra-passe?"),
        .changePassword: ("Change password", "Mudar palavra-passe"),
        .qr: ("QR code", "Código QR"),
        .qrText: ("Print it and put it at the door or on the counter. It opens your booking page.", "Imprime e põe à porta ou no balcão. Abre a tua página de marcações."),
        .shareQR: ("Share QR code", "Partilhar código QR"),
        .aboutApp: ("About DailyWorkPlan", "Sobre o DailyWorkPlan"),
        .version: ("Version", "Versão"),
        .several: ("You can choose up to 6.", "Podes escolher até 6."),
        .change: ("Change", "Mudar"),
        .contactEmail: ("Email for clients", "Email para clientes"),
        .contactHint: ("The phone, the email for clients and the address appear on your page. The time zone also changes the time shown for bookings already made.", "O telefone, o email para clientes e a morada aparecem na tua página. O fuso horário muda também a hora mostrada nas marcações já feitas."),
        .timezone: ("Time zone", "Fuso horário"),
        .noContact: ("Clients have no way to reach you yet. Add a phone or an email in Settings.", "Os clientes ainda não têm como te contactar. Adiciona um telefone ou um email em Definições."),
        .moreClients: ("These are the 100 most recent. Search to find the others.", "Estes são os 100 mais recentes. Procura para encontrar os outros."),
        .signupPrivacy: ("By creating an account you accept the privacy policy.", "Ao criar conta, aceitas a política de privacidade."),
        .servicesMany: ("%d services", "%d serviços"),
        .moveTitle: ("Move booking?", "Mudar marcação?"),
        .moveEmails: ("The client gets an email with the new time.", "O cliente recebe um email com a nova hora."),
        .dragHint: ("Hold and drag to change the time.", "Mantém premido e arrasta para mudar a hora."),
        .offline: ("No connection. Showing what was saved on %@.", "Sem ligação. A mostrar o que foi guardado a %@."),
        .notices: ("Notifications on this device", "Avisos neste dispositivo"),
        .noticeBefore: ("Before each booking", "Antes de cada marcação"),
        .noticeNew: ("New online bookings, with the app open", "Novas marcações online, com a app aberta"),
        .never: ("Never", "Nunca"),
        .noticesDenied: ("Allow notifications in the iOS Settings", "Permitir avisos nas Definições do iOS"),
        .noticesText: ("They show the name of the client and are updated each time you open the app.", "Mostram o nome do cliente e atualizam-se sempre que abres a app."),
        .newOnline: ("New online booking", "Nova marcação online"),
        .e_staff_has_bookings: ("This person has upcoming bookings. Move or cancel them first.", "Esta pessoa tem marcações por acontecer. Muda-as ou cancela-as primeiro."),
        .e_last_staff: ("A business needs at least one person.", "O negócio precisa de pelo menos uma pessoa."),
        .e_team_full: ("The team is full.", "A equipa está completa."),
        .e_image_invalid: ("This file is not a photo we can use.", "Este ficheiro não é uma fotografia que possamos usar."),
        .e_image_too_big: ("This photo is too big.", "Esta fotografia é demasiado grande."),
        .e_gallery_full: ("The gallery is full. Remove a photo first.", "A galeria está cheia. Remove primeiro uma fotografia."),
        .e_has_upcoming: ("This client has an upcoming booking. Cancel it first.", "Este cliente tem uma marcação por acontecer. Cancela-a primeiro."),
    ]
}
