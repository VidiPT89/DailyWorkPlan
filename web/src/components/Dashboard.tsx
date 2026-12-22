'use client'
import { useState } from 'react'
import type { Business, Closures, Hours, Picture, Service, Staff } from '@/lib/types'
import { Agenda } from './Agenda'
import { Clients } from './Clients'
import { ClosuresEditor } from './ClosuresEditor'
import { WeekEditor } from './HoursEditor'
import { PageEditor } from './PageEditor'
import { RulesEditor } from './RulesEditor'
import { ServicesEditor } from './ServicesEditor'
import { SettingsPanel } from './SettingsPanel'
import { Summary } from './Summary'
import { TeamEditor } from './TeamEditor'
import { Logo, useText } from './ui'

const TABS = ['agenda', 'clients', 'summary', 'business', 'settings'] as const
const PARTS = ['services', 'team', 'hours', 'page'] as const

export function Dashboard({ initial }: { initial: { business: Business; services: Service[]; hours: Hours[]; closures: Closures; images: Picture[]; team: Staff[] } }) {
  const { t } = useText()
  const [tab, setTab] = useState<(typeof TABS)[number]>('agenda')
  const [part, setPart] = useState<(typeof PARTS)[number]>('services')
  const [business, setBusiness] = useState(initial.business)
  const [services, setServices] = useState(initial.services)
  const [hours, setHours] = useState(initial.hours)
  const [closures, setClosures] = useState(initial.closures)
  const [images, setImages] = useState(initial.images)
  const [team, setTeam] = useState(initial.team)
  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 sm:px-6 sm:pb-12">
      <header className="flex items-center justify-between gap-4 py-4">
        <Logo />
        <span className="truncate font-semibold text-soft">{business.name}</span>
      </header>
      <nav aria-label="DailyWorkPlan" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] sm:static sm:mb-7 sm:gap-6 sm:border-t-0 sm:border-b sm:bg-transparent">
        {TABS.map((k) => (
          <button key={k} type="button" aria-current={k === tab ? 'page' : undefined} onClick={() => setTab(k)}
            className={`min-h-14 flex-1 border-t-2 px-0.5 text-[0.8125rem] font-semibold sm:min-h-11 sm:flex-none sm:border-t-0 sm:border-b-2 sm:text-base ${k === tab ? 'border-accent text-accent' : 'border-transparent text-soft hover:text-ink'}`}>{t(k)}</button>
        ))}
      </nav>
      <main>
        {tab === 'agenda' && <Agenda business={business} services={services} hours={hours} closures={closures} team={team} />}
        {tab === 'clients' && <Clients business={business} />}
        {tab === 'summary' && <Summary />}
        {tab === 'business' && (
          <>
            <nav aria-label={t('business')} className="mb-7 grid grid-cols-4 gap-1 rounded-lg border border-line p-1 sm:w-fit">
              {PARTS.map((k) => (
                <button key={k} type="button" aria-current={k === part ? 'page' : undefined} onClick={() => setPart(k)}
                  className={`min-h-10 rounded-md px-1 text-sm font-semibold sm:px-5 ${k === part ? 'bg-accent text-accent-ink' : 'hover:bg-tint'}`}>{t(k)}</button>
              ))}
            </nav>
            {part === 'services' && <ServicesEditor services={services} onChange={setServices} />}
            {part === 'team' && <TeamEditor team={team} services={services} hours={hours} onChange={setTeam} />}
            {part === 'hours' && (
              <div className="grid grid-cols-1 gap-12">
                <div><WeekEditor hours={hours} onChange={setHours} /></div>
                <ClosuresEditor business={business} closures={closures} team={team} onBusiness={setBusiness} onChange={setClosures} />
                <RulesEditor business={business} onChange={setBusiness} />
              </div>
            )}
            {part === 'page' && <PageEditor business={business} images={images} onChange={setBusiness} onImages={setImages} />}
          </>
        )}
        {tab === 'settings' && <SettingsPanel business={business} onChange={setBusiness} />}
      </main>
    </div>
  )
}
