'use client'
import { useState } from 'react'
import { api, codeOf } from '@/lib/client'
import { longDay, span, type Locale } from '@/lib/i18n'
import { clock, localDate, localMinute } from '@/lib/time'
import { Brand } from './Brand'
import { SlotPicker } from './SlotPicker'
import { ErrorText, ResultHeading, SettingsButton, useText } from './ui'

type Props = {
  token: string; state: 'open' | 'cancelled' | 'late'; startsAt: string; service: string; staff: string | null; locale: Locale
  /** The visit has ended. */
  over: boolean; rebookOk: boolean
  business: { name: string; slug: string; timezone: string; accent: string; cancelNotice: number }; today: string; last: string
}

export function ManageBooking({ token, business, today, last, ...p }: Props) {
  const { t, locale } = useText(p.locale)
  const [state, setState] = useState<Props['state'] | 'moved'>(p.state)
  const [startsAt, setStartsAt] = useState(p.startsAt)
  const [step, setStep] = useState<'view' | 'move' | 'cancel'>('view')
  const [slot, setSlot] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [stopped, setStopped] = useState(false)
  const label = (iso: string) => `${longDay(localDate(new Date(iso), business.timezone), locale)}, ${clock(localMinute(new Date(iso), business.timezone))}`

  async function send(data: { action: 'cancel' } | { action: 'move'; startsAt: string }) {
    setBusy(true)
    setError(null)
    try {
      await api(`/public/manage/${token}`, 'POST', data)
      if (data.action === 'move') { setStartsAt(data.startsAt); setState('moved') } else setState('cancelled')
      setStep('view'); setSlot(null)
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(codeOf(e))
      if (codeOf(e) === 'slot_taken') { setSlot(null); setRound((n) => n + 1) }
    } finally { setBusy(false) }
  }
  async function stop() {
    setBusy(true); setError(null)
    try { await api(`/public/manage/${token}`, 'POST', { action: 'stop' }); setStopped(true) } catch (e) { setError(codeOf(e)) } finally { setBusy(false) }
  }
  const active = state === 'open' || state === 'moved'
  return (
    <Brand accent={business.accent} lang={locale}>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-16">
        <header className="mb-6 flex items-center justify-between gap-3">
          <a href={`/${business.slug}`} className="py-2 font-display text-lg font-bold underline-offset-4 hover:underline">{business.name}</a>
          <SettingsButton fallback={p.locale} />
        </header>
        <div className="card p-6">
          {state === p.state ? <h1 className="text-2xl font-bold">{t(state === 'cancelled' ? 'cancelledTitle' : 'manageTitle')}</h1>
            : <ResultHeading key={state + startsAt} level="h1" className="text-2xl font-bold">{t(state === 'cancelled' ? 'cancelledTitle' : 'movedTitle')}</ResultHeading>}
          <p className="mt-4 text-lg font-semibold">{p.service}{p.staff && ` ${t('withPerson')} ${p.staff}`}</p>
          <p className={`text-lg first-letter:uppercase ${state === 'cancelled' ? 'text-soft line-through' : ''}`}>{label(startsAt)}</p>
          {state === 'late' && !p.over && <p className="mt-4 text-soft">{t('cancelLate')}</p>}
          {active && business.cancelNotice > 0 && <p className="mt-4 text-sm text-soft">{t('manageUntil')} {span(business.cancelNotice)} {t('before')}.</p>}
          {step === 'view' && (
            <div className="mt-6 grid gap-3">
              {(p.over || state === 'cancelled') && <a href={`/${business.slug}?again=${token}`} className="btn-main">{t('bookAgain')}</a>}
              {state !== 'cancelled' && !p.over && <a href={`/api/public/manage/${token}/calendar`} className="btn-main">{t('addToCalendar')}</a>}
              {active && <button type="button" className="btn-soft" onClick={() => setStep('move')}>{t('changeTime')}</button>}
              {active && <button type="button" className="btn-danger" onClick={() => setStep('cancel')}>{t('cancelBooking')}</button>}
              {!active && <a href={`/${business.slug}`} className="btn-soft">{t('keep')}</a>}
            </div>
          )}
          {step === 'cancel' && (
            <div className="mt-6 grid gap-3">
              <p className="font-semibold">{t('confirmCancelPublic')}</p>
              <ErrorText code={error} locale={locale} />
              <button type="button" disabled={busy} className="btn-danger" onClick={() => send({ action: 'cancel' })}>{t('cancelBooking')}</button>
              <button type="button" className="btn-soft" onClick={() => { setStep('view'); setError(null) }}>{t('keepTime')}</button>
            </div>
          )}
        </div>
        {p.rebookOk && step === 'view' && (
          <div className="mt-6 text-center text-sm text-soft">
            {stopped ? <p role="status">{t('rebookStopped')}</p> : <button type="button" disabled={busy} className="min-h-11 underline underline-offset-4" onClick={stop}>{t('rebookStop')}</button>}
            <ErrorText code={error} locale={locale} />
          </div>
        )}
        {step === 'move' && (
          <div className="mt-8 grid grid-cols-1 gap-4">
            <SlotPicker url={`/public/manage/${token}/slots?`} round={round} today={today} last={last} timezone={business.timezone} fallback={p.locale} slot={slot} onSlot={(s) => { setSlot(s); setError(null) }} />
            <ErrorText code={error} locale={locale} />
            {slot && <button type="button" disabled={busy} className="btn-main min-h-13 text-lg" onClick={() => send({ action: 'move', startsAt: slot })}>{t('confirmChange')} {label(slot)}</button>}
            <button type="button" className="btn-soft" onClick={() => { setStep('view'); setSlot(null); setError(null) }}>{t('keepTime')}</button>
          </div>
        )}
      </main>
    </Brand>
  )
}
