'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import { isClosed, openStatus } from '@/lib/closures'
import { longDay, money, weekdayName } from '@/lib/i18n'
import type { PublicPage, Repeat } from '@/lib/public'
import { MAX_SERVICES } from '@/lib/rules'
import { addDays, clock, localDate, localMinute, weekday } from '@/lib/time'
import { Brand } from './Brand'
import { Gallery } from './Gallery'
import { SlotPicker } from './SlotPicker'
import { ErrorText, Field, ResultHeading, SettingsButton, useText } from './ui'

type Done = { startsAt: string; serviceName: string; manageToken: string; staffName: string | null; email: string }

export function PublicBooking({ page, repeat, now: loadedAt }: { page: PublicPage; repeat: Repeat; now: string }) {
  const { business, services, images } = page
  const { t, locale } = useText(business.locale)
  const [now, setNow] = useState(() => new Date(loadedAt))
  const today = localDate(now, business.timezone)
  const [pickedIds, setPickedIds] = useState(repeat?.serviceIds.length ? repeat.serviceIds : services.length === 1 ? [services[0].id] : [])
  const picked = pickedIds.flatMap((id) => services.find((s) => s.id === id) ?? [])
  const [staffId, setStaffId] = useState(repeat?.staffId ?? '')
  const [slot, setSlot] = useState<string | null>(null)
  // One per chosen time, so that sending the form twice never books twice.
  const [requestId, setRequestId] = useState<string>()
  const [round, setRound] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const people = picked.length ? page.staff.filter((s) => !picked.some((p) => s.skips.includes(p.id))) : []
  const minutes = picked.reduce((sum, s) => sum + s.durationMinutes, 0)
  const cents = picked.reduce((sum, s) => sum + s.priceCents, 0)
  const base = `/public/${business.slug}`
  const cover = images.find((i) => i.kind === 'cover')
  const logo = images.find((i) => i.kind === 'logo')
  const gallery = images.filter((i) => i.kind === 'gallery')

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  // The link is personal. Taken out of the address, so that nobody shares it by accident.
  useEffect(() => { if (repeat) window.history.replaceState(null, '', `/${business.slug}`) }, [repeat, business.slug])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { consent, rebook, ...data } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError(null)
    try {
      const r = await api<Omit<Done, 'email'>>(`${base}/bookings`, 'POST', { ...data, consent: consent === 'on', rebook: rebook === 'on', serviceIds: picked.map((s) => s.id), staffId: staffId || undefined, requestId, startsAt: slot, locale })
      setDone({ ...r, email: String(data.email) })
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(codeOf(e))
      if (codeOf(e) === 'slot_taken') { setSlot(null); setRound((n) => n + 1) }
    } finally {
      setBusy(false)
    }
  }

  function toggle(id: string) {
    setPickedIds((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]))
    setStaffId(''); setSlot(null); setError(null)
  }

  return (
    <Brand accent={business.accent} lang={locale}>
      {business.isDemo && <aside aria-label={t('sample')} className="bg-ink px-4 py-2.5 text-center text-sm font-semibold text-page">{t('sampleBanner')}</aside>}
      {cover && !done && <div className="relative h-[34dvh] max-h-[26rem] min-h-44 w-full bg-tint sm:h-[42dvh]"><Image src={`/api/images/${cover.id}`} alt="" fill preload sizes="100vw" className="object-cover" /></div>}
      <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        <header className="flex items-start justify-between gap-3 py-5">
          <div className="flex min-w-0 items-start gap-4">
            {logo && <Image src={`/api/images/${logo.id}`} alt="" width={logo.width} height={logo.height} className={`relative size-20 shrink-0 rounded-2xl border border-line bg-card object-contain p-1.5 sm:size-24 ${cover && !done ? '-mt-12' : ''}`} />}
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold break-words sm:text-5xl">{business.name}</h1>
              <OpenNow page={page} now={now} />
            </div>
          </div>
          <SettingsButton fallback={business.locale} />
        </header>
        {done ? (
          <main className="card mx-auto max-w-xl p-6">
            <Tick />
            <ResultHeading level="h2" className="mt-4 text-2xl font-bold">{t('bookedTitle')}</ResultHeading>
            <p className="mt-3 text-lg font-semibold">{done.serviceName}{done.staffName && ` ${t('withPerson')} ${done.staffName}`}</p>
            <p className="text-lg first-letter:uppercase">{longDay(localDate(new Date(done.startsAt), business.timezone), locale)}, {clock(localMinute(new Date(done.startsAt), business.timezone))}</p>
            <p className="mt-3 text-soft">{business.isDemo ? t('sampleBooked') : `${t('bookedText')} ${done.email}`}</p>
            <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
              <a href={`/api/public/manage/${done.manageToken}/calendar`} className="btn-main">{t('addToCalendar')}</a>
              <a href={`/manage/${done.manageToken}`} className="btn-soft">{t('manageBooking')}</a>
              <button type="button" className="btn-soft" onClick={() => { setDone(null); setSlot(null); setRound((n) => n + 1) }}>{t('bookAnother')}</button>
            </div>
          </main>
        ) : (
          <div className="grid grid-cols-1 gap-12 pt-2 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
            <main className="grid grid-cols-1 content-start gap-9">
              {repeat && picked.length > 0 && <p className="card bg-tint p-5"><b>{t('welcomeBack')} {repeat.name}.</b> {t('welcomeBackText')}</p>}
              {services.length === 0 ? <p className="card p-6 text-soft">{t('noServicesPublic')}</p> : (
                <section>
                  <h2 className="text-xl font-bold">{t('chooseService')}</h2>
                  {services.length > 1 && <p className="mt-0.5 text-soft">{t('severalServices')}</p>}
                  <div className="mt-3 grid gap-2">
                    {services.map((s) => (
                      <button key={s.id} type="button" aria-pressed={picked.includes(s)} disabled={picked.length >= MAX_SERVICES && !picked.includes(s)} onClick={() => toggle(s.id)}
                        className={`flex min-h-14 items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left ${picked.includes(s) ? 'border-accent bg-tint ring-1 ring-accent' : 'border-line bg-card hover:bg-tint'}`}>
                        <span className="min-w-0 font-semibold break-words">{s.name}<span className="block text-sm font-normal text-soft">{s.durationMinutes} {t('min')}</span></span>
                        <span className="shrink-0 tabular-nums">{s.priceCents ? money(s.priceCents, locale) : <span className="text-sm text-soft">{t('free')}</span>}</span>
                      </button>
                    ))}
                  </div>
                  {picked.length > 1 && <p className="mt-3 font-semibold" aria-live="polite">{picked.length} {t('servicesCount')} · {minutes} {t('min')}{cents > 0 && ` · ${money(cents, locale)}`}</p>}
                </section>
              )}
              {people.length > 1 && (
                <section>
                  <h2 className="mb-3 text-xl font-bold">{t('choosePerson')}</h2>
                  <div className="flex flex-wrap gap-2">
                    {[{ id: '', name: t('anyone') }, ...people].map((s) => (
                      <button key={s.id} type="button" aria-pressed={s.id === staffId} onClick={() => { setStaffId(s.id); setSlot(null) }}
                        className={`min-h-11 rounded-full border px-4 font-semibold ${s.id === staffId ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-card hover:bg-tint'}`}>{s.name}</button>
                    ))}
                  </div>
                </section>
              )}
              {picked.length > 0 && people.length === 0 && <p role="status" className="card p-5">{t(picked.length > 1 ? 'nobodyDoesAll' : 'nobodyDoes')}</p>}
              {people.length > 0 && (
                <div>
                  <SlotPicker url={`${base}/slots?service=${picked.map((s) => s.id).join()}&${staffId && `staff=${staffId}&`}`} round={round} today={today} last={addDays(today, business.maxDays)} timezone={business.timezone} fallback={business.locale}
                    slot={slot} onSlot={(s) => { setSlot(s); setRequestId(crypto.randomUUID?.()); setError(null) }} />
                  {!slot && <ErrorText code={error} locale={locale} />}
                </div>
              )}
              {people.length > 0 && slot && (
                <form onSubmit={submit} className="grid gap-4">
                  <h2 className="text-xl font-bold">{t('yourDetails')}</h2>
                  <Field label={t('name')}>{(id) => <input id={id} name="name" defaultValue={repeat?.name} required minLength={2} maxLength={80} autoComplete="name" className="field" />}</Field>
                  <Field label={t('email')}>{(id) => <input id={id} name="email" type="email" defaultValue={repeat?.email} required autoComplete="email" className="field" />}</Field>
                  <Field label={t('phone')} hint={t('optional')}>{(id) => <input id={id} name="phone" type="tel" maxLength={40} autoComplete="tel" className="field" />}</Field>
                  <Field label={t('note')} hint={t('optional')}>{(id) => <textarea id={id} name="note" maxLength={500} rows={2} className="field py-2" />}</Field>
                  <label className="flex min-h-11 items-center gap-3">
                    <input type="checkbox" name="consent" required className="size-5 shrink-0 accent-accent" />
                    <span>{t('consentStart')} <Link href="/privacy" target="_blank" className="font-semibold underline underline-offset-4">{t('privacyPolicy')}</Link></span>
                  </label>
                  {business.rebookEmail && !business.isDemo && (
                    <label className="flex min-h-11 items-center gap-3">
                      <input type="checkbox" name="rebook" defaultChecked={repeat?.rebook ?? true} className="size-5 shrink-0 accent-accent" />
                      <span>{t('rebookChoice')}</span>
                    </label>
                  )}
                  <ErrorText code={error} locale={locale} />
                  <button disabled={busy} className="btn-main min-h-13 text-lg">{t('book')} · {clock(localMinute(new Date(slot), business.timezone))}</button>
                </form>
              )}
            </main>
            <aside className="grid grid-cols-1 content-start gap-9">
              {gallery.length > 0 && <Gallery pictures={gallery} business={business.name} fallback={business.locale} />}
              {business.about && <section><h2 className="mb-2 text-xl font-bold">{t('about')}</h2><p className="max-w-[60ch] leading-relaxed break-words whitespace-pre-line">{business.about}</p></section>}
              <Week page={page} today={today} />
              {(business.address || business.phone || business.contactEmail) && (
                <address className="grid justify-items-start gap-3 not-italic">
                  {business.address && <p>{business.address}</p>}
                  <span className="flex flex-wrap gap-2">
                    {business.address && <a className="btn-soft" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${business.name}, ${business.address}`)}`}>{t('directions')}</a>}
                    {business.phone && <a className="btn-soft" href={`tel:${business.phone}`}>{business.phone}</a>}
                    {business.contactEmail && <a className="btn-soft break-all" href={`mailto:${business.contactEmail}`}>{business.contactEmail}</a>}
                  </span>
                </address>
              )}
            </aside>
          </div>
        )}
        <footer className="mt-14 flex flex-wrap items-center justify-between gap-x-6 border-t border-line pt-5 text-sm text-soft"><span>{t('bookingsBy')} <Link href="/" className="inline-block py-2 font-semibold underline underline-offset-4">DailyWorkPlan</Link></span><Link href="/privacy" className="inline-block py-2 underline underline-offset-4">{t('privacy')}</Link></footer>
      </div>
    </Brand>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 56 56" className="tick size-14 text-accent" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="28" cy="28" r="25" pathLength="1" /><path d="M17 29l8 8 15-17" pathLength="1" />
    </svg>
  )
}

function OpenNow({ page, now }: { page: PublicPage; now: Date }) {
  const { business, hours, timeOff, holidays } = page
  const { t, locale } = useText(business.locale)
  const status = openStatus({ hours, timeOff, holidays, now, timeZone: business.timezone })
  if (!status) return null
  const today = localDate(now, business.timezone)
  return (
    <p className="mt-1.5 text-soft">
      {status.open ? <><b className="font-semibold text-accent">{t('openNow')}</b>, <span className="whitespace-nowrap">{t('closesAt')} {clock(status.until % 1440)}</span></> : (
        <><b className="font-semibold text-ink">{t('closedNow')}</b>, {t('opensAt')} {status.date !== today && `${longDay(status.date, locale)} `}<span className="whitespace-nowrap">{t('at')} {clock(status.minute)}</span></>
      )}
    </p>
  )
}

/** The next seven days, so that days off show up on the right day. */
function Week({ page, today }: { page: PublicPage; today: string }) {
  const { t, locale } = useText(page.business.locale)
  return (
    <section>
      <h2 className="mb-2 text-xl font-bold">{t('openingHours')}</h2>
      <dl>
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((date) => {
          const day = isClosed(date, page.timeOff, page.holidays) ? [] : page.hours.filter((h) => h.weekday === weekday(date))
          return (
            <div key={date} className={`flex justify-between gap-4 py-1.5 ${date === today ? 'font-semibold' : ''}`}>
              <dt className="first-letter:uppercase">{weekdayName(weekday(date), locale)}</dt>
              <dd className="text-right tabular-nums">{day.length ? day.map((h) => <span key={h.open} className="block">{clock(h.open)}–{clock(h.close % 1440)}</span>) : <span className="text-soft">{t('closed')}</span>}</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
