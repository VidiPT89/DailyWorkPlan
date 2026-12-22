'use client'
import Link from 'next/link'
import { AREAS } from '@/lib/areas'
import { money } from '@/lib/i18n'
import { clock } from '@/lib/time'
import { useState } from 'react'
import { Credits } from './Credits'
import { Intro } from './Intro'
import { Logo, SettingsButton, useText } from './ui'

export function Landing({ intro, samples }: { intro: boolean; samples: Record<string, string> }) {
  const { t, locale } = useText()
  const [picked, setPicked] = useState(AREAS[0])
  // Sample day built from the chosen area's own services.
  const sample = [540, 615, 690].map((start, i) => ({ start, service: picked.services[i % picked.services.length] }))
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {intro && <Intro />}
      <header className="flex items-center justify-between py-4">
        <Logo />
        <nav className="flex items-center gap-1">
          <Link href="/login" className="btn hover:bg-tint">{t('login')}</Link>
          <SettingsButton />
        </nav>
      </header>
      <main>
        <section className="grid gap-10 py-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-20">
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">{t('heroTitle')}</h1>
            <p className="mt-5 max-w-[46ch] text-lg text-soft">{t('heroText')}</p>
            <Link href={`/signup?area=${picked.id}`} className="btn-main mt-8 min-h-13 px-6 text-lg">{t('start')}</Link>
          </div>
          <div className="card p-4 sm:p-6">
            <h2 className="text-xl font-bold">{t('forAreas')}</h2>
            <p className="mt-1 text-soft">{t('forAreasText')}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <button key={a.id} type="button" aria-pressed={a === picked} onClick={() => setPicked(a)}
                  className={`min-h-11 rounded-full border px-4 font-semibold ${a === picked ? 'border-accent bg-accent text-accent-ink' : 'border-line hover:bg-tint'}`}>{a.label[locale]}</button>
              ))}
            </div>
            <ul className="mt-5 grid gap-2">
              {sample.map(({ start, service }) => (
                <li key={start} className="flex items-center gap-4 rounded-lg bg-tint px-4 py-3">
                  <span className="font-semibold tabular-nums">{clock(start)}</span>
                  <span className="min-w-0 flex-1 font-semibold">{service.name[locale]}<span className="block text-sm font-normal text-soft">{service.minutes} {t('min')}</span></span>
                  {service.cents > 0 && <span className="tabular-nums">{money(service.cents, locale)}</span>}
                </li>
              ))}
            </ul>
            {samples[picked.id] && <Link href={`/${samples[picked.id]}`} className="btn-soft mt-4">{t('seeSample')}</Link>}
          </div>
        </section>
        <ol className="grid gap-8 border-t border-line py-12 sm:grid-cols-3">
          {(['step1', 'step2', 'step3'] as const).map((k) => (
            <li key={k}><h2 className="text-xl font-bold">{t(k)}</h2><p className="mt-2 max-w-[36ch] text-soft">{t(`${k}Text`)}</p></li>
          ))}
        </ol>
      </main>
      <footer className="flex flex-wrap items-start justify-between gap-4 border-t border-line py-6 text-sm text-soft"><Credits /><Link href="/privacy" className="inline-block py-2 underline underline-offset-4">{t('privacy')}</Link></footer>
    </div>
  )
}
