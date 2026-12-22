'use client'
import { PRIVACY_VERSION } from '@/lib/rules'
import { intl, type Locale } from '@/lib/i18n'
import { Logo, SettingsButton, useText } from './ui'

/** Must match what the code does. When it changes, change PRIVACY_VERSION too. */
const TEXT: Record<Locale, { title: string; updated: string; parts: [string, string[]][] }> = {
  en: {
    title: 'Privacy', updated: 'Version of',
    parts: [
      ['When you book with a business', [
        'We keep your name, email, the service and time you chose and, if you write them, your phone and note. We also keep when you accepted this policy.',
        'They are used to manage your booking and to send you the confirmation, changes and a reminder. After the visit you get one email with a link to book again, unless you untick it when booking. Every one of those emails has a link to stop them. The business you booked with decides how they are used. DailyWorkPlan stores them for it.',
        'The business may keep a private note about you, for example a preference. It is included if you ask for a copy of your data and is deleted with it.',
        'The business may add its own list of clients, with name, email and phone. The same rules apply to them.',
        'Do not write health information in the note.',
      ]],
      ['When you have a business account', [
        'We keep your email, a protected version of your password that cannot be read, your business details, team, photos, services, hours and bookings. Location and camera details are removed from the photos you upload.',
      ]],
      ['Who we are', [
        'DailyWorkPlan is made and run by David Arsénio Martins (ividi.dev). Companies that host the website and deliver the emails handle the data only for that purpose.',
      ]],
      ['What we do not do', ['There are no ads or trackers. Your data is not sold. Other businesses cannot see it.']],
      ['Cookies and security', [
        'We only use cookies to keep you logged in and to remember your language, your appearance and that you have seen the opening presentation.',
        'To stop abuse, we count attempts by internet address (IP) and by email. Only a code made from them is stored, and it is deleted after about a day.',
      ]],
      ['How long it is kept', [
        'Bookings stay in the business history until the business deletes your data or its account.',
        'Deleting a business account removes its page, photos, services, clients, bookings and emails.',
        'Copies of the emails we send are deleted after 90 days.',
        'Safety copies of the whole database are deleted after 14 days.',
      ]],
      ['Your rights', [
        'You can ask the business for a copy of your data, a correction or its deletion. The contacts are on its page, or you can answer the confirmation email. In Portugal, you can also complain to the CNPD (cnpd.pt).',
      ]],
    ],
  },
  pt: {
    title: 'Privacidade', updated: 'Versão de',
    parts: [
      ['Quando faz uma marcação', [
        'Guardamos o seu nome, o email, o serviço e a hora que escolheu e, se os escrever, o telefone e a nota. Guardamos também quando aceitou esta política.',
        'Servem para gerir a marcação e para lhe enviar a confirmação, as alterações e um lembrete. Depois da visita recebe um email com um link para marcar outra vez, a não ser que tire esse visto ao marcar. Cada um desses emails tem um link para deixar de os receber. O negócio onde marcou decide como são usados. O DailyWorkPlan guarda-os em nome dele.',
        'O negócio pode guardar uma nota privada sobre si, por exemplo uma preferência. Vem incluída se pedir uma cópia dos seus dados e é apagada com eles.',
        'O negócio pode juntar a sua própria lista de clientes, com nome, email e telefone. Aplicam-se as mesmas regras.',
        'Não escreva informação de saúde na nota.',
      ]],
      ['Quando tem uma conta de negócio', [
        'Guardamos o seu email, uma versão protegida da palavra-passe que não pode ser lida, os dados do negócio, a equipa, as fotografias, os serviços, o horário e as marcações. A localização e os dados da câmara são retirados das fotografias que enviar.',
      ]],
      ['Quem somos', [
        'O DailyWorkPlan é feito e gerido por David Arsénio Martins (ividi.dev). As empresas que alojam o site e entregam os emails só tratam os dados para esse fim.',
      ]],
      ['O que não fazemos', ['Não há publicidade nem rastreadores. Os seus dados não são vendidos. Os outros negócios não os conseguem ver.']],
      ['Cookies e segurança', [
        'Só usamos cookies para manter a sessão iniciada e para guardar o idioma, a aparência e se já viu a apresentação inicial.',
        'Para evitar abusos, contamos as tentativas por endereço de internet (IP) e por email. Só fica guardado um código feito a partir deles, que é apagado ao fim de cerca de um dia.',
      ]],
      ['Durante quanto tempo', [
        'As marcações ficam no histórico do negócio até este apagar os seus dados ou a conta.',
        'Eliminar a conta de um negócio apaga a página, as fotografias, os serviços, os clientes, as marcações e os emails.',
        'As cópias dos emails que enviamos são apagadas ao fim de 90 dias.',
        'As cópias de segurança de toda a base de dados são apagadas ao fim de 14 dias.',
      ]],
      ['Os seus direitos', [
        'Pode pedir ao negócio uma cópia dos seus dados, a correção ou a eliminação. Os contactos estão na página dele, ou pode responder ao email de confirmação. Em Portugal, pode também apresentar queixa à CNPD (cnpd.pt).',
      ]],
    ],
  },
}

export function PrivacyText() {
  const { locale } = useText()
  const text = TEXT[locale]
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-4"><Logo /><SettingsButton /></header>
      <main className="pt-6">
        <h1 className="text-4xl font-extrabold">{text.title}</h1>
        <p className="mt-2 text-soft">{text.updated} {new Intl.DateTimeFormat(intl(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(PRIVACY_VERSION))}</p>
        {text.parts.map(([title, paragraphs]) => (
          <section key={title} className="mt-8 grid gap-3">
            <h2 className="text-xl font-bold">{title}</h2>
            {paragraphs.map((p) => <p key={p} className="leading-relaxed">{p}</p>)}
          </section>
        ))}
      </main>
    </div>
  )
}
