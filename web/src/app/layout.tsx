import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Figtree } from 'next/font/google'
import { cookies, headers } from 'next/headers'
import { PrefsProvider, type Theme } from '@/components/ui'
import { isLocale, type Locale } from '@/lib/i18n'
import { siteUrl } from '@/lib/mail'
import './globals.css'

const body = Figtree({ subsets: ['latin'], variable: '--font-body' })
const head = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-head' })

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'DailyWorkPlan', template: '%s · DailyWorkPlan' },
  description: 'Online booking for small businesses. Bookings and clients, day by day.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default async function Layout({ children }: LayoutProps<'/'>) {
  const jar = await cookies()
  const saved = jar.get('dwp_locale')?.value
  const locale = isLocale(saved) ? saved : null
  // Until someone chooses, the language of the browser.
  const guess: Locale = /^\s*pt/i.test((await headers()).get('accept-language') ?? '') ? 'pt' : 'en'
  const t = jar.get('dwp_theme')?.value
  const theme: Theme = t === 'light' || t === 'dark' ? t : 'system'
  return (
    <html lang={locale ?? guess} data-theme={theme === 'system' ? undefined : theme} className={`${body.variable} ${head.variable}`} suppressHydrationWarning>
      <body><PrefsProvider locale={locale} guess={guess} theme={theme}>{children}</PrefsProvider></body>
    </html>
  )
}
