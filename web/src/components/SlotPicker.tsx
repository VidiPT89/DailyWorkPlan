'use client'
import { useEffect, useState } from 'react'
import { api, codeOf } from '@/lib/client'
import { intl, longDay, weekdayShort, type Locale } from '@/lib/i18n'
import { addDays, weekday } from '@/lib/time'
import { ErrorText, useText } from './ui'

type Props = {
  /** Ends with "?" or "&", the day is added to it. */
  url: string
  /** Changing it asks for the times again. */
  round: number
  today: string; last: string; timezone: string; fallback: Locale
  slot: string | null; onSlot: (s: string | null) => void
}

export function SlotPicker({ url, round, today, last, timezone, fallback, slot, onSlot }: Props) {
  const { t, locale } = useText(fallback)
  const [chosen, setDate] = useState(today)
  // A page left open past midnight moves on to the new day.
  const date = chosen < today ? today : chosen
  // Results remember which question they answer, so a late reply never shows under another day.
  const [result, setResult] = useState<{ key: string; slots: string[]; next: string | null; error: string | null } | null>(null)
  const key = `${url}|${date}|${round}`
  useEffect(() => {
    let live = true
    api<{ slots: string[]; next: string | null }>(`${url}date=${date}`)
      .then((r) => live && setResult({ key, slots: r.slots, next: r.next, error: null }))
      .catch((e) => live && setResult({ key, slots: [], next: null, error: codeOf(e) }))
    return () => { live = false }
  }, [url, date, key])
  const pick = (d: string) => { setDate(d); onSlot(null) }
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - Math.min(3, Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)))).filter((d) => d <= last)
  const current = result?.key === key ? result : null
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t('chooseTime')}</h2>
        <input type="date" aria-label={t('chooseDay')} value={date} min={today} max={last} className="field w-auto"
          onChange={(e) => { const v = e.target.value; if (v >= today && v <= last) pick(v) }} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {week.map((d) => (
          <button key={d} type="button" aria-pressed={d === date} aria-label={longDay(d, locale)} onClick={() => pick(d)}
            className={`min-h-16 min-w-12 flex-1 rounded-xl border text-center ${d === date ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-card hover:bg-tint'}`}>
            <span className="block text-xs">{weekdayShort(weekday(d), locale)}</span>
            <span className="block text-lg font-bold tabular-nums">{Number(d.slice(8))}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-soft first-letter:uppercase">{longDay(date, locale)}</p>
      <div className="mt-3 min-h-28" aria-live="polite">
        {!current ? <p className="text-soft">{t('loading')}</p> : current.error ? <ErrorText code={current.error} locale={locale} /> : current.slots.length === 0 ? (
          <>
            <p className="text-soft">{t('noTimes')}</p>
            {current.next && <button type="button" className="btn-soft mt-3" onClick={() => pick(current.next!)}>{t('nextFree')} {longDay(current.next, locale)}</button>}
          </>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {current.slots.map((s) => (
              <button key={s} type="button" aria-pressed={s === slot} onClick={() => onSlot(s)}
                className={`min-h-11 rounded-lg border font-semibold tabular-nums ${s === slot ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-card hover:bg-tint'}`}>
                {new Intl.DateTimeFormat(intl(locale), { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(s))}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
