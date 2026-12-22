'use client'
import { useEffect, useState } from 'react'
import { api, codeOf } from '@/lib/client'
import { intl, money } from '@/lib/i18n'
import type { Stats } from '@/lib/types'
import { ErrorText, useText } from './ui'

const PERIODS = [[7, 'last7'], [30, 'last30'], [90, 'last90']] as const
type Bar = { from: string; to: string; count: number }

/** Ninety bars are too many to read, so long periods are shown in groups of seven days, counted back from today. */
function group(days: Stats['days'], size: number): Bar[] {
  const bars: Bar[] = []
  for (let end = days.length; end > 0; end -= size) {
    const part = days.slice(Math.max(0, end - size), end)
    bars.unshift({ from: part[0].date, to: part[part.length - 1].date, count: part.reduce((n, d) => n + d.count, 0) })
  }
  return bars
}

export function Summary() {
  const { t, locale } = useText()
  const [days, setDays] = useState<number>(30)
  const [loaded, setLoaded] = useState<{ days: number; stats: Stats } | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    api<Stats>(`/stats?days=${days}`).then((stats) => { if (live) { setLoaded({ days, stats }); setError(null) } }).catch((e) => live && setError(codeOf(e)))
    return () => { live = false }
  }, [days])
  const s = loaded?.stats
  return (
    <>
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t('summary')}</h1>
      <div role="group" aria-label={t('period')} className="mt-5 flex w-fit rounded-lg border border-line p-1">
        {PERIODS.map(([v, k]) => (
          <button key={v} type="button" aria-pressed={v === days} onClick={() => setDays(v)} className={`min-h-10 rounded-md px-4 text-sm font-semibold ${v === days ? 'bg-accent text-accent-ink' : 'hover:bg-tint'}`}>{t(k)}</button>
        ))}
      </div>
      <div className="mt-3"><ErrorText code={error} locale={locale} /></div>
      {!s ? !error && <p className="mt-6 text-soft">{t('loading')}</p> : (
        <div className={`mt-6 grid grid-cols-1 gap-10 transition-opacity ${loaded.days === days ? '' : 'opacity-50'}`}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-5">
            <Figure label={t('bookings')} value={String(s.bookings)} />
            <Figure label={t('valueOfBookings')} value={money(s.valueCents, locale)} hint={t('valueHint')} />
            <Figure label={t('occupancy')} value={s.occupancy === null ? '–' : `${s.occupancy}%`} hint={t('occupancyHint')} />
            <Figure label={t('noShows')} value={String(s.noShows)} />
            <Figure label={t('next7')} value={String(s.next7)} />
          </dl>
          {s.bookings === 0 ? <p className="text-soft">{t('noStats')}</p> : (
            <>
              <Columns title={t(days === 90 ? 'perWeek' : 'perDay')} bars={group(s.days, days === 90 ? 7 : 1)} />
              <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
                <Ranking title={t('topServices')} items={s.services} />
                {s.staff.length > 0 && <Ranking title={t('byPerson')} items={s.staff} />}
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm font-semibold first-letter:uppercase">{label}</dt>
      <dd className="mt-0.5 text-3xl font-semibold">{value}</dd>
      {hint && <dd className="mt-1 max-w-[24ch] text-sm text-soft">{hint}</dd>}
    </div>
  )
}

function Columns({ title, bars }: { title: string; bars: Bar[] }) {
  const { t, locale } = useText()
  const [active, setActive] = useState<number | null>(null)
  const short = (d: string) => new Intl.DateTimeFormat(intl(locale), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))
  const name = (b: Bar) => (b.from === b.to ? short(b.from) : `${short(b.from)} – ${short(b.to)}`)
  const highest = Math.max(...bars.map((b) => b.count))
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * 4 >= highest) ?? Math.ceil(highest / 4)
  const max = Math.ceil(highest / step) * step
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step)
  // A few dates are enough. The others are in the label of each bar and in the table.
  const every = Math.ceil(bars.length / 5)
  return (
    <section>
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="card mt-4 p-4 pt-10">
        <div className="relative ml-8 h-48">
          {ticks.map((v) => (
            <div key={v} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(v / max) * 100}%` }}><span className="absolute -top-2.5 -left-8 w-6 text-right text-sm text-soft tabular-nums">{v}</span></div>
          ))}
          <ul className="absolute inset-0 flex">
            {bars.map((b, i) => (
              <li key={b.from} className="relative flex-1">
                <button type="button" aria-label={`${name(b)}: ${b.count} ${t(b.count === 1 ? 'booking' : 'bookings')}`} tabIndex={b.count ? 0 : -1}
                  onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                  className="flex h-full w-full items-end justify-center px-px">
                  <span className={`block w-full max-w-6 rounded-t-[4px] bg-accent ${active === i ? 'brightness-125' : ''}`} style={{ height: `${(b.count / max) * 100}%` }} />
                </button>
                {active === i && (
                  <span aria-hidden className={`pointer-events-none absolute z-1 rounded-lg border border-line bg-card px-3 py-1.5 text-sm whitespace-nowrap shadow-md ${i < bars.length / 2 ? 'left-0' : 'right-0'}`} style={{ bottom: `calc(${(b.count / max) * 100}% + 6px)` }}>
                    <b className="font-semibold">{b.count} {t(b.count === 1 ? 'booking' : 'bookings')}</b> <span className="text-soft">{name(b)}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden className="mt-2 ml-8 flex text-sm text-soft">
          {bars.map((b, i) => <span key={b.from} className="relative h-5 flex-1">{(bars.length - 1 - i) % every === 0 && <span className={`absolute whitespace-nowrap ${i === bars.length - 1 && bars.length > 14 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>{short(b.from)}</span>}</span>)}
        </div>
      </div>
      <details className="mt-3">
        <summary className="w-fit cursor-pointer py-2 font-semibold text-accent underline underline-offset-4">{t('seeTable')}</summary>
        <table className="mt-2 w-full max-w-sm">
          <thead className="sr-only"><tr><th>{t('day')}</th><th>{t('bookings')}</th></tr></thead>
          <tbody>{bars.map((b) => <tr key={b.from} className="border-b border-line"><th scope="row" className="py-1.5 text-left font-normal">{name(b)}</th><td className="py-1.5 text-right tabular-nums">{b.count}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  )
}

function Ranking({ title, items }: { title: string; items: { name: string; count: number }[] }) {
  const max = Math.max(...items.map((i) => i.count))
  return (
    <section>
      <h2 className="text-xl font-bold">{title}</h2>
      <ul className="mt-3 grid gap-3">
        {items.map((i) => (
          <li key={i.name}>
            <span className="break-words">{i.name}</span>
            <span className="mt-1 flex items-center gap-2"><span aria-hidden className="h-3 rounded-r-[4px] bg-accent" style={{ width: `${(i.count / max) * 85}%` }} /><span className="text-sm font-semibold tabular-nums">{i.count}</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
