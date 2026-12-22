import type { Locale } from './i18n'

/** Templates by line of work. A new area only needs an entry here. */
type Template = {
  id: string
  label: Record<Locale, string>
  client: Record<Locale, string>
  services: { name: Record<Locale, string>; minutes: number; cents: number }[]
}

const customer = { en: 'Client', pt: 'Cliente' }

export const AREAS: Template[] = [
  {
    id: 'barber', label: { en: 'Barber', pt: 'Barbeiro' }, client: customer,
    services: [
      { name: { en: 'Haircut', pt: 'Corte de cabelo' }, minutes: 30, cents: 1200 },
      { name: { en: 'Beard', pt: 'Barba' }, minutes: 20, cents: 800 },
      { name: { en: 'Haircut and beard', pt: 'Corte e barba' }, minutes: 45, cents: 1800 },
    ],
  },
  {
    id: 'beauty', label: { en: 'Beauty', pt: 'Estética' }, client: customer,
    services: [
      { name: { en: 'Manicure', pt: 'Manicure' }, minutes: 45, cents: 1500 },
      { name: { en: 'Waxing', pt: 'Depilação' }, minutes: 30, cents: 1200 },
      { name: { en: 'Facial', pt: 'Limpeza de pele' }, minutes: 60, cents: 3500 },
    ],
  },
  {
    id: 'tutoring', label: { en: 'Tutoring', pt: 'Explicações' }, client: { en: 'Student', pt: 'Aluno' },
    services: [
      { name: { en: '60-minute lesson', pt: 'Aula de 60 minutos' }, minutes: 60, cents: 1500 },
      { name: { en: '90-minute lesson', pt: 'Aula de 90 minutos' }, minutes: 90, cents: 2000 },
    ],
  },
  {
    id: 'studio', label: { en: 'Studio', pt: 'Estúdio' }, client: customer,
    services: [
      { name: { en: 'Individual session', pt: 'Sessão individual' }, minutes: 60, cents: 4000 },
      { name: { en: 'Photo shoot', pt: 'Sessão fotográfica' }, minutes: 90, cents: 9000 },
      { name: { en: 'Studio rental, 2 hours', pt: 'Aluguer do estúdio, 2 horas' }, minutes: 120, cents: 6000 },
    ],
  },
  {
    id: 'other', label: { en: 'Other', pt: 'Outra área' }, client: customer,
    services: [{ name: { en: 'Appointment', pt: 'Marcação' }, minutes: 60, cents: 0 }],
  },
]

export const area = (id: string) => AREAS.find((a) => a.id === id) ?? AREAS[AREAS.length - 1]
