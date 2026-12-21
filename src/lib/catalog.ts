export type Locale = "pt" | "en";
export type Category = "barber" | "beauty" | "physio" | "tutor" | "studio";

export type Localized = { pt: string; en: string };

export type Service = {
  id: string;
  name: Localized;
  description: Localized;
  durationMinutes: number;
  priceCents: number;
};

export type DayHours = { open: string; close: string } | null;

export type Business = {
  id: string;
  category: Category;
  name: string;
  neighborhood: Localized;
  address: string;
  phone: string;
  tagline: Localized;
  story: Localized;
  hours: DayHours[];
  services: Service[];
  palette: { from: string; to: string; ink: string };
};

export const categories: { id: Category | "all"; label: Localized }[] = [
  { id: "all", label: { pt: "Todos", en: "All" } },
  { id: "barber", label: { pt: "Barbeiros", en: "Barbers" } },
  { id: "beauty", label: { pt: "Esteticistas", en: "Beauty" } },
  { id: "physio", label: { pt: "Fisioterapeutas", en: "Physiotherapists" } },
  { id: "tutor", label: { pt: "Explicadores", en: "Tutors" } },
  { id: "studio", label: { pt: "Estúdios", en: "Studios" } },
];

const weekday = (open: string, close: string): DayHours => ({ open, close });

export const businesses: Business[] = [
  {
    id: "farol",
    category: "barber",
    name: "Barbearia Farol",
    neighborhood: { pt: "Cascais centro", en: "Cascais centre" },
    address: "Rua Direita, Cascais",
    phone: "+351 214 000 101",
    tagline: {
      pt: "Corte clássico, barba ao detalhe, hora marcada.",
      en: "Classic cuts, careful beards, time kept.",
    },
    story: {
      pt: "Uma barbearia de bairro junto à marina. O Farol trabalha com hora marcada para ninguém esperar de pé junto à montra.",
      en: "A neighbourhood barber by the marina. Farol works by appointment so nobody waits on the pavement.",
    },
    hours: [null, weekday("09:30", "19:00"), weekday("09:30", "19:00"), weekday("09:30", "19:00"), weekday("09:30", "19:00"), weekday("09:30", "19:00"), weekday("09:00", "14:00")],
    palette: { from: "#3b2a22", to: "#c4784a", ink: "#f6efe6" },
    services: [
      {
        id: "farol-corte",
        name: { pt: "Corte clássico", en: "Classic cut" },
        description: { pt: "Lavagem, corte e acabamento.", en: "Wash, cut and finish." },
        durationMinutes: 30,
        priceCents: 1800,
      },
      {
        id: "farol-barba",
        name: { pt: "Barba e toalha quente", en: "Beard and hot towel" },
        description: { pt: "Contorno, navalha e óleo.", en: "Shape, razor and oil." },
        durationMinutes: 30,
        priceCents: 1500,
      },
      {
        id: "farol-completo",
        name: { pt: "Corte e barba", en: "Cut and beard" },
        description: { pt: "O serviço completo da casa.", en: "The house's full service." },
        durationMinutes: 60,
        priceCents: 3000,
      },
    ],
  },
  {
    id: "olival",
    category: "beauty",
    name: "Atelier Olival",
    neighborhood: { pt: "Estoril", en: "Estoril" },
    address: "Avenida de Nice, Estoril",
    phone: "+351 214 000 202",
    tagline: {
      pt: "Pele, mãos e um ritmo calmo.",
      en: "Skin, hands and an unhurried pace.",
    },
    story: {
      pt: "Um atelier pequeno no Estoril, com luz de manhã e tratamentos marcados com folga entre clientes.",
      en: "A small Estoril atelier, morning light, and treatments booked with room between clients.",
    },
    hours: [null, weekday("10:00", "19:00"), weekday("10:00", "19:00"), weekday("10:00", "19:00"), weekday("10:00", "19:00"), weekday("10:00", "19:00"), weekday("10:00", "14:00")],
    palette: { from: "#5c3a42", to: "#e2b7a4", ink: "#fff8f4" },
    services: [
      {
        id: "olival-rosto",
        name: { pt: "Limpeza de pele", en: "Facial cleanse" },
        description: { pt: "Diagnóstico, limpeza e hidratação.", en: "Assessment, cleanse and hydration." },
        durationMinutes: 60,
        priceCents: 4500,
      },
      {
        id: "olival-maos",
        name: { pt: "Manicure", en: "Manicure" },
        description: { pt: "Cuidado das mãos e verniz.", en: "Hand care and polish." },
        durationMinutes: 45,
        priceCents: 2500,
      },
      {
        id: "olival-sobrancelhas",
        name: { pt: "Design de sobrancelhas", en: "Brow design" },
        description: { pt: "Desenho e correção.", en: "Shape and tidy." },
        durationMinutes: 30,
        priceCents: 1800,
      },
    ],
  },
  {
    id: "passo",
    category: "physio",
    name: "Clínica Passo",
    neighborhood: { pt: "Parede", en: "Parede" },
    address: "Rua Dr. José Joaquim de Almeida, Parede",
    phone: "+351 214 000 303",
    tagline: {
      pt: "Avaliação, tratamento e regresso ao movimento.",
      en: "Assess, treat, and get moving again.",
    },
    story: {
      pt: "Fisioterapia na Parede, com sessões de duração certa e lembrete uma hora antes.",
      en: "Physiotherapy in Parede, with sessions of the right length and a reminder one hour before.",
    },
    hours: [null, weekday("08:30", "19:30"), weekday("08:30", "19:30"), weekday("08:30", "19:30"), weekday("08:30", "19:30"), weekday("08:30", "19:30"), null],
    palette: { from: "#1d3d3a", to: "#7eb8a8", ink: "#f3fbf8" },
    services: [
      {
        id: "passo-avaliacao",
        name: { pt: "Avaliação inicial", en: "First assessment" },
        description: { pt: "História, testes e plano.", en: "History, tests and a plan." },
        durationMinutes: 45,
        priceCents: 5000,
      },
      {
        id: "passo-sessao",
        name: { pt: "Sessão de tratamento", en: "Treatment session" },
        description: { pt: "Terapia manual e exercício.", en: "Manual therapy and exercise." },
        durationMinutes: 45,
        priceCents: 4200,
      },
      {
        id: "passo-desporto",
        name: { pt: "Recuperação desportiva", en: "Sports recovery" },
        description: { pt: "Carga, mobilidade e regresso ao treino.", en: "Load, mobility and return to training." },
        durationMinutes: 60,
        priceCents: 5500,
      },
    ],
  },
  {
    id: "contas",
    category: "tutor",
    name: "Casa das Contas",
    neighborhood: { pt: "São João do Estoril", en: "São João do Estoril" },
    address: "Rua de Londres, São João do Estoril",
    phone: "+351 214 000 404",
    tagline: {
      pt: "Matemática e português, com hora certa.",
      en: "Maths and Portuguese, on the hour.",
    },
    story: {
      pt: "Explicações em grupo pequeno. Os encarregados marcam a sessão e recebem a confirmação no email.",
      en: "Small-group tutoring. Parents book the session and get the confirmation by email.",
    },
    hours: [null, weekday("15:00", "20:00"), weekday("15:00", "20:00"), weekday("15:00", "20:00"), weekday("15:00", "20:00"), weekday("15:00", "20:00"), weekday("10:00", "13:00")],
    palette: { from: "#243656", to: "#d7a15a", ink: "#f7f3ea" },
    services: [
      {
        id: "contas-mat",
        name: { pt: "Matemática, 50 min", en: "Maths, 50 min" },
        description: { pt: "Do 5.º ao 12.º ano.", en: "Years 5 to 12." },
        durationMinutes: 50,
        priceCents: 2200,
      },
      {
        id: "contas-port",
        name: { pt: "Português, 50 min", en: "Portuguese, 50 min" },
        description: { pt: "Leitura, escrita e exame.", en: "Reading, writing and exam practice." },
        durationMinutes: 50,
        priceCents: 2200,
      },
      {
        id: "contas-exame",
        name: { pt: "Preparação de exame", en: "Exam preparation" },
        description: { pt: "Sessão longa antes da prova.", en: "A longer session before the paper." },
        durationMinutes: 90,
        priceCents: 3600,
      },
    ],
  },
  {
    id: "mare",
    category: "studio",
    name: "Estúdio Maré",
    neighborhood: { pt: "Guincho", en: "Guincho" },
    address: "Estrada do Guincho, Cascais",
    phone: "+351 214 000 505",
    tagline: {
      pt: "Yoga e pilates com o Atlântico ao fundo.",
      en: "Yoga and pilates with the Atlantic behind the room.",
    },
    story: {
      pt: "Um estúdio no Guincho com turmas pequenas. Cada aula tem lugares contados e marcação prévia.",
      en: "A Guincho studio with small classes. Every session has a counted number of places and is booked ahead.",
    },
    hours: [weekday("09:00", "13:00"), weekday("08:00", "20:00"), weekday("08:00", "20:00"), weekday("08:00", "20:00"), weekday("08:00", "20:00"), weekday("08:00", "20:00"), weekday("09:00", "13:00")],
    palette: { from: "#1c3348", to: "#e7c39a", ink: "#f4f7f8" },
    services: [
      {
        id: "mare-yoga",
        name: { pt: "Yoga ao amanhecer", en: "Sunrise yoga" },
        description: { pt: "Aula de 60 minutos, tapete incluído.", en: "A 60-minute class, mat included." },
        durationMinutes: 60,
        priceCents: 1600,
      },
      {
        id: "mare-pilates",
        name: { pt: "Pilates", en: "Pilates" },
        description: { pt: "Turma pequena, nível misto.", en: "Small class, mixed level." },
        durationMinutes: 50,
        priceCents: 1800,
      },
      {
        id: "mare-privado",
        name: { pt: "Sessão privada", en: "Private session" },
        description: { pt: "Uma hora só para si.", en: "One hour, just for you." },
        durationMinutes: 60,
        priceCents: 4500,
      },
    ],
  },
];

export function getBusiness(id: string): Business | undefined {
  return businesses.find((business) => business.id === id);
}

export function getService(businessId: string, serviceId: string): Service | undefined {
  return getBusiness(businessId)?.services.find((service) => service.id === serviceId);
}

export function t(locale: Locale, value: Localized): string {
  return value[locale];
}

export function formatPrice(cents: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "pt" ? "pt-PT" : "en-GB", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}
