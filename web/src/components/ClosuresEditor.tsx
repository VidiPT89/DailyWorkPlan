'use client'
import { useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import { hasHolidays } from '@/lib/closures'
import { intl } from '@/lib/i18n'
import type { Business, Closures, Staff } from '@/lib/types'
import { ErrorText, Field, Heading, useText } from './ui'

type Props = { business: Business; closures: Closures; team: Staff[]; onBusiness: (b: Business) => void; onChange: (c: Closures) => void }

export function ClosuresEditor({ business, closures, team, onBusiness, onChange }: Props) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [conflicts, setConflicts] = useState(0)
  const [from, setFrom] = useState('')
  const day = (d: string) => new Intl.DateTimeFormat(intl(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(null); setConflicts(0)
    try { await action() } catch (e) { setError(codeOf(e)) } finally { setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    void run(async () => {
      const r = await api<Closures & { conflicts: number }>('/time-off', 'POST', Object.fromEntries(new FormData(form)))
      onChange(r); setConflicts(r.conflicts); form.reset(); setFrom('')
    })
  }
  return (
    <section>
      <Heading title={t('timeOff')} text={t('timeOffText')} />
      {hasHolidays(business.timezone) && (
        <label className="mt-4 flex min-h-11 w-fit items-center gap-3">
          <input type="checkbox" checked={business.closeHolidays} disabled={busy} className="size-5 accent-accent" onChange={(e) => {
            const closeHolidays = e.target.checked
            void run(async () => { onBusiness((await api<{ business: Business }>('/business', 'PATCH', { closeHolidays })).business); onChange(await api<Closures>('/time-off')) })
          }} />
          {t('closeHolidays')}
        </label>
      )}
      {closures.timeOff.length === 0 ? <p className="mt-3 text-soft">{t('noTimeOff')}</p> : (
        <ul className="card mt-4 divide-y divide-line">
          {closures.timeOff.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
              <span className="min-w-0 break-words"><b className="font-semibold">{day(r.startsOn)}{r.endsOn !== r.startsOn && ` – ${day(r.endsOn)}`}</b>{(r.note || team.length > 1) && <span className="block text-sm text-soft">{[team.length > 1 && (r.staffId ? team.find((s) => s.id === r.staffId)?.name : t('everyone')), r.note].filter(Boolean).join(' · ')}</span>}</span>
              <button type="button" disabled={busy} aria-label={`${t('remove')} ${day(r.startsOn)}`} className="grid size-11 shrink-0 place-items-center rounded-lg text-xl text-soft hover:bg-tint"
                onClick={() => run(async () => onChange(await api<Closures>(`/time-off/${r.id}`, 'DELETE')))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="mt-5 grid grid-cols-2 items-end gap-3 sm:grid-cols-[auto_auto_auto_1fr_auto]">
        <Field label={t('from')}>{(id) => <input id={id} name="startsOn" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} className="field" />}</Field>
        <Field label={t('to')}>{(id) => <input key={from} id={id} name="endsOn" type="date" required min={from} defaultValue={from} className="field" />}</Field>
        {team.length > 1 && <div className="col-span-2 sm:col-span-1"><Field label={t('person')}>{(id) => <select id={id} name="staffId" className="field"><option value="">{t('everyone')}</option>{team.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field></div>}
        <div className="col-span-2 sm:col-span-1"><Field label={t('note')} hint={t('optional')}>{(id) => <input id={id} name="note" maxLength={100} className="field" />}</Field></div>
        <button disabled={busy} className="btn-soft col-span-2 sm:col-span-1">{t('addTimeOff')}</button>
      </form>
      <div className="mt-3"><ErrorText code={error} locale={locale} />{conflicts > 0 && <p role="status" className="font-medium text-now">{t('conflicts')} {conflicts}</p>}</div>
    </section>
  )
}
