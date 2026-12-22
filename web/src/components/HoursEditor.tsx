'use client'
import { useState } from 'react'
import { api, codeOf } from '@/lib/client'
import { weekdayName } from '@/lib/i18n'
import { clock } from '@/lib/time'
import type { Hours } from '@/lib/types'
import { ErrorText, useText } from './ui'

const parse = (v: string) => { const [h, m] = v.split(':').map(Number); return h * 60 + m }
// A time field has no 24:00, so midnight as a closing time is shown as 00:00.
const closing = (v: string) => parse(v) || 1440

export const hoursOverlap = (draft: Hours[]) =>
  draft.some((a, i) => !Number.isFinite(a.open) || !Number.isFinite(a.close) || a.open >= a.close || draft.some((b, j) => i !== j && a.weekday === b.weekday && a.open < b.close && b.open < a.close))

export function WeekEditor({ hours, onChange }: { hours: Hours[]; onChange: (h: Hours[]) => void }) {
  const { t, locale } = useText()
  const [draft, setDraft] = useState(hours)
  const [state, setState] = useState<{ error: string | null; saved: boolean; busy: boolean }>({ error: null, saved: false, busy: false })
  const edit = (next: Hours[]) => { setDraft(next); setState({ error: null, saved: false, busy: false }) }

  async function save() {
    if (hoursOverlap(draft)) return setState({ error: 'overlap', saved: false, busy: false })
    setState({ error: null, saved: false, busy: true })
    try {
      const r = await api<{ hours: Hours[] }>('/hours', 'PUT', draft)
      setDraft(r.hours); onChange(r.hours); setState({ error: null, saved: true, busy: false })
    } catch (e) { setState({ error: codeOf(e), saved: false, busy: false }) }
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t('hours')}</h1>
      <p className="mt-1 text-soft">{t('hoursText')}</p>
      <div className="mt-6"><WeekFields hours={draft} onChange={edit} /></div>
      <div className="mt-5 flex items-center gap-4">
        <button type="button" disabled={state.busy} onClick={save} className="btn-main">{t('saveHours')}</button>
        <span role="status" className="font-semibold text-accent">{state.saved && t('saved')}</span>
        <ErrorText code={state.error} locale={locale} />
      </div>
    </>
  )
}

export function WeekFields({ hours, onChange }: { hours: Hours[]; onChange: (h: Hours[]) => void }) {
  const { t, locale } = useText()
  return (
    <ul className="card divide-y divide-line">
      {[1, 2, 3, 4, 5, 6, 0].map((day) => {
        const periods = hours.map((h, index) => ({ ...h, index })).filter((h) => h.weekday === day)
        const name = weekdayName(day, locale)
        const lastClose = Math.max(480, ...periods.map((p) => p.close))
        return (
          <li key={day} className="grid gap-2 px-4 py-3 sm:grid-cols-[9rem_1fr_auto] sm:items-start sm:gap-4">
            <span className="pt-2.5 font-semibold first-letter:uppercase">{name}</span>
            <div className="grid gap-2">
              {periods.length === 0 && <span className="pt-2.5 text-soft">{t('closed')}</span>}
              {periods.map((p) => (
                <div key={p.index} className="flex items-center gap-2">
                  <input type="time" required aria-label={`${name}, ${t('time')}`} value={Number.isFinite(p.open) ? clock(p.open) : ''} onChange={(e) => onChange(hours.map((h, i) => (i === p.index ? { ...h, open: parse(e.target.value) } : h)))} className="field w-auto" />
                  <span aria-hidden>–</span>
                  <input type="time" required aria-label={`${name}, ${t('until')}`} value={Number.isFinite(p.close) ? clock(p.close % 1440) : ''} onChange={(e) => onChange(hours.map((h, i) => (i === p.index ? { ...h, close: closing(e.target.value) } : h)))} className="field w-auto" />
                  <button type="button" aria-label={`${t('remove')} ${name} ${clock(p.open || 0)}`} onClick={() => onChange(hours.filter((_, i) => i !== p.index))} className="grid size-11 place-items-center rounded-lg text-xl text-soft hover:bg-tint">×</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn-soft w-fit" disabled={lastClose >= 1380} onClick={() => onChange([...hours, { weekday: day, open: lastClose + 60, close: Math.min(lastClose + 300, 1440) }])}>{t('addPeriod')}</button>
          </li>
        )
      })}
    </ul>
  )
}
