'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { area } from '@/lib/areas'
import { api, codeOf } from '@/lib/client'
import { daysOffOf, isClosed } from '@/lib/closures'
import { whatsapp } from '@/lib/contacts'
import { longDay, money, reminderText, weekdayShort } from '@/lib/i18n'
import { MAX_REPEAT, MAX_SERVICES, REPEAT_WEEKS } from '@/lib/rules'
import { addDays, clock, localDate, localMinute, weekday, zonedToUtc } from '@/lib/time'
import type { Booking, Business, Closures, Customer, Hours, Service, Staff } from '@/lib/types'
import { Dialog, ErrorText, Field, useText } from './ui'

const HOUR = 72 // px
const STEP = 15 // minutes, when dragging
type Move = { booking: Booking; minute: number; laneId: string }
const toMinute = (v: string) => { const [h, m] = v.split(':').map(Number); return h * 60 + m }

/** The Monday of that week: the agenda loads one week at a time. */
const mondayOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7))

export function Agenda({ business, services, hours, closures, team }: { business: Business; services: Service[]; hours: Hours[]; closures: Closures; team: Staff[] }) {
  const { t, locale } = useText()
  const tz = business.timezone
  const [now, setNow] = useState(() => new Date())
  const today = localDate(now, tz)
  const [date, setDate] = useState(today)
  const [loaded, setLoaded] = useState<{ week: string; bookings: Booking[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState<'booking' | 'block' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const [ghost, setGhost] = useState<Move | null>(null)
  const [moving, setMoving] = useState<Move | null>(null)
  const grab = useRef<{ x: number; y: number; offset: number; dragging: boolean } | null>(null)
  const lanesRef = useRef<HTMLDivElement>(null)
  const [person, setPerson] = useState<string | null>(null)
  const week = mondayOf(date)

  const load = useCallback(async (signal?: { live: boolean }) => {
    try {
      const { bookings } = await api<{ bookings: Booking[] }>(`/bookings?from=${week}&to=${addDays(week, 6)}`)
      if (signal && !signal.live) return
      setLoaded({ week, bookings }); setError(null)
    } catch (e) {
      if (signal && !signal.live) return
      if (codeOf(e) === 'signed_out') window.location.assign('/login')
      setError(codeOf(e))
    }
  }, [week])

  // New online bookings appear without reloading the page.
  useEffect(() => {
    const signal = { live: true }
    const tick = () => { if (!document.hidden) { setNow(new Date()); void load(signal) } }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(signal)
    const timer = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { signal.live = false; clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [load])

  const several = team.length > 1
  const chosen = several && team.some((p) => p.id === person) ? person : null
  const all = loaded?.week === week ? loaded.bookings.filter((b) => !chosen || b.staffId === chosen) : null
  const dayStart = zonedToUtc(date, 0, tz)
  const dayEnd = zonedToUtc(addDays(date, 1), 0, tz)
  const items = (all ?? []).filter((b) => new Date(b.startsAt) < dayEnd && new Date(b.endsAt) > dayStart).map((b) => ({
    ...b,
    from: new Date(b.startsAt) <= dayStart ? 0 : localMinute(new Date(b.startsAt), tz),
    to: new Date(b.endsAt) >= dayEnd ? 1440 : localMinute(new Date(b.endsAt), tz),
  }))
  const openOf = (p: Staff | null) => (isClosed(date, daysOffOf(closures.timeOff, p?.id ?? null), closures.holidays) ? [] : (p?.hours ?? hours).filter((h) => h.weekday === weekday(date)))
  // One column per person. Bookings of someone who left the team get their own column.
  const shown = several ? team.filter((p) => (chosen ? p.id === chosen : p.active || items.some((i) => i.staffId === p.id))) : []
  const lanes = several
    ? [...shown.map((p) => ({ id: p.id, name: p.name, open: openOf(p), items: items.filter((i) => i.staffId === p.id) })),
      ...(items.some((i) => !i.staffId) ? [{ id: 'none', name: t('leftTeam'), open: [], items: items.filter((i) => !i.staffId) }] : [])]
    : [{ id: team[0]?.id ?? 'one', name: '', open: openOf(team[0] ?? null), items }]
  const open = lanes.flatMap((l) => l.open)
  const off = !open.length && lanes.every((l) => isClosed(date, daysOffOf(closures.timeOff, l.id), closures.holidays))
  const next = date === today ? items.filter((i) => i.kind === 'booking' && i.status === 'confirmed' && new Date(i.startsAt) > now).sort((a, b) => a.from - b.from)[0] : undefined
  const first = Math.floor(Math.min(...open.map((h) => h.open), ...items.map((i) => i.from), 540) / 60)
  const last = Math.ceil(Math.max(...open.map((h) => h.close), ...items.map((i) => i.to), 1080) / 60)
  const y = (minute: number) => ((minute - first * 60) / 60) * HOUR
  const nowMinute = localMinute(now, tz)
  const count = items.filter((i) => i.kind === 'booking').length
  const selected = items.find((i) => i.id === openId)

  /** Dragging is for the mouse. With a finger it would fight with scrolling, so there the time changes in the booking itself. */
  const canDrag = (b: (typeof items)[number]) => b.status === 'confirmed' && new Date(b.startsAt) >= dayStart && new Date(b.endsAt) <= dayEnd
  function onGrab(e: PointerEvent, b: (typeof items)[number]) {
    grab.current = null
    if (e.pointerType === 'touch' || e.button !== 0 || !canDrag(b)) return
    grab.current = { x: e.clientX, y: e.clientY, offset: e.clientY - e.currentTarget.getBoundingClientRect().top, dragging: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onDrag(e: PointerEvent, b: (typeof items)[number]) {
    const g = grab.current
    if (!g || !lanesRef.current || (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6)) return
    g.dragging = true
    const area = lanesRef.current.getBoundingClientRect()
    const lane = lanes[Math.max(0, Math.min(lanes.length - 1, Math.floor(((e.clientX - area.left) / area.width) * lanes.length)))]
    const minute = Math.round((((e.clientY - g.offset - area.top) / HOUR) * 60) / STEP) * STEP + first * 60
    setGhost({ booking: b, minute: Math.max(0, Math.min(1440 - (b.to - b.from), minute)), laneId: lane.id === 'none' ? b.staffId ?? 'none' : lane.id })
  }
  function onDrop(b: (typeof items)[number]) {
    if (ghost && (ghost.minute !== b.from || (several && ghost.laneId !== (b.staffId ?? 'none')))) setMoving(ghost)
    else setGhost(null)
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold first-letter:uppercase sm:text-4xl">{longDay(date, locale)}</h1>
          <p className="mt-1 text-soft">{all ? (count ? `${count} ${t(count === 1 ? 'booking' : 'bookings')}` : t(off ? 'dayOff' : open.length ? 'emptyDay' : 'closedDay')) : t('loading')}{next && ` · ${t('nextUp')}: ${clock(next.from)}, ${next.customerName}`}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-soft" onClick={() => setAdding('block')}>{t('blockTime')}</button>
          <button type="button" className="btn-main" onClick={() => setAdding('booking')} disabled={!services.length}>{t('newBooking')}</button>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2">
        <button type="button" className="btn-soft px-3 text-xl" aria-label={t('previousWeek')} onClick={() => setDate(addDays(date, -7))}>‹</button>
        <button type="button" className="btn-soft" disabled={date === today} onClick={() => setDate(today)}>{t('today')}</button>
        <button type="button" className="btn-soft px-3 text-xl" aria-label={t('nextWeek')} onClick={() => setDate(addDays(date, 7))}>›</button>
        <input type="date" aria-label={t('chooseDay')} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="field ml-auto w-auto" />
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-2">
        {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map((d) => {
          const n = all?.filter((b) => b.kind === 'booking' && localDate(new Date(b.startsAt), tz) === d).length ?? 0
          return (
            <button key={d} type="button" aria-pressed={d === date} onClick={() => setDate(d)}
              className={`grid min-h-18 content-center justify-items-center rounded-xl border ${d === date ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-card hover:bg-tint'}`}>
              <span className="sr-only">{`${longDay(d, locale)}, ${n} ${t(n === 1 ? 'booking' : 'bookings')}`}</span>
              <span aria-hidden className="text-xs">{weekdayShort(weekday(d), locale)}</span>
              <span aria-hidden className={`text-lg leading-tight font-bold tabular-nums ${d === today && d !== date ? 'text-now' : ''}`}>{Number(d.slice(8))}</span>
              <span aria-hidden className="h-4 text-xs font-semibold tabular-nums">{n > 0 && n}</span>
            </button>
          )
        })}
      </div>
      {several && (
        <div role="group" aria-label={t('team')} className="mt-3 flex flex-wrap gap-2">
          {[{ id: null, name: t('everyone') }, ...team].map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === chosen} onClick={() => setPerson(p.id)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${p.id === chosen ? 'border-accent bg-tint text-accent' : 'border-line bg-card hover:bg-tint'}`}>{p.name}</button>
          ))}
        </div>
      )}
      <div className="mt-3"><ErrorText code={error} locale={locale} /></div>

      <div className="card mt-3 overflow-x-auto">
        <div style={{ minWidth: `${4 + lanes.length * (lanes.length > 1 ? 8.5 : 1)}rem` }}>
          {lanes.length > 1 && <div className="flex border-b border-line pl-16">{lanes.map((l) => <h2 key={l.id} className="min-w-0 flex-1 truncate border-l border-line px-2 py-2 font-sans text-sm font-semibold tracking-normal">{l.name}</h2>)}</div>}
          <div className="relative" style={{ height: (last - first) * HOUR + 24 }}>
            <div className="absolute inset-x-0 top-3 bottom-3">
              <div className="absolute inset-y-0 right-0 left-16 flex">
                {lanes.map((l) => (
                  <div key={l.id} aria-hidden className={`relative flex-1 ${lanes.length > 1 ? 'border-l border-line' : ''}`}>
                    {l.open.map((h) => <div key={h.open} className="absolute inset-x-0 bg-tint/45" style={{ top: y(h.open), height: y(h.close) - y(h.open) }} />)}
                  </div>
                ))}
              </div>
              {Array.from({ length: last - first + 1 }, (_, i) => (
                <div key={i} aria-hidden className="absolute right-0 left-16 border-t border-line" style={{ top: i * HOUR }}>
                  <span className="absolute -top-2.5 -left-13 text-sm text-soft tabular-nums">{clock((first + i) * 60)}</span>
                </div>
              ))}
              <div ref={lanesRef} className="absolute inset-y-0 right-0 left-16 flex">
                {lanes.map((l) => (
                  <ul key={l.id} aria-label={l.name || undefined} className="relative min-w-0 flex-1">
                    {ghost?.laneId === l.id && (
                      <li aria-hidden className="pointer-events-none absolute inset-x-1 z-2 rounded-lg border-2 border-dashed border-accent bg-card px-2 py-0.5 text-sm font-semibold tabular-nums shadow-md"
                        style={{ top: y(ghost.minute), height: Math.max(y(localMinute(new Date(ghost.booking.endsAt), tz) || 1440) - y(localMinute(new Date(ghost.booking.startsAt), tz)), 24) }}>{clock(ghost.minute)}</li>
                    )}
                    {l.items.map((b) => {
                      const height = Math.max(y(b.to) - y(b.from) - 2, 22)
                      const label = b.kind === 'block' ? b.note || t('blocked') : b.customerName || t('erased')
                      const narrow = lanes.length > 1
                      return (
                        <li key={b.id} className={`absolute ${narrow ? 'inset-x-1' : 'right-2 left-2'}`} style={{ top: y(b.from) + 1, height }}>
                          <button type="button" title={canDrag(b) ? t('dragHint') : undefined} onClick={() => { if (grab.current?.dragging) grab.current = null; else setOpenId(b.id) }}
                            onPointerDown={(e) => onGrab(e, b)} onPointerMove={(e) => onDrag(e, b)} onPointerUp={() => onDrop(b)} onPointerCancel={() => setGhost(null)}
                            className={`flex h-full w-full overflow-hidden rounded-lg border-l-4 text-left leading-tight ${narrow ? 'gap-x-2 px-2 text-sm' : 'gap-x-3 px-3'} ${height < 44 ? 'items-center' : narrow ? 'flex-col py-1.5' : 'items-start py-2'} ${ghost?.booking.id === b.id ? 'opacity-40' : ''} ${
                              b.kind === 'block' ? 'border-soft bg-line text-soft' : b.status === 'confirmed' ? 'border-accent bg-tint' : 'border-line bg-page text-soft'}`}>
                            <span className={`shrink-0 text-sm font-semibold tabular-nums ${narrow && height < 44 ? 'max-sm:sr-only' : ''}`}>{clock(b.from)}</span>
                            <span className="max-w-full min-w-0 truncate"><b className={b.status === 'no_show' ? 'line-through' : ''}>{label}</b>{b.serviceName && <span className="text-sm text-soft"> · {b.serviceName}</span>}{b.status !== 'confirmed' && <span className="text-sm"> · {t(b.status)}</span>}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ))}
              </div>
              {date === today && nowMinute >= first * 60 && nowMinute <= last * 60 && (
                <div aria-hidden className="pointer-events-none absolute right-0 left-15 z-1 border-t-2 border-now" style={{ top: y(nowMinute) }}><span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-now" /></div>
              )}
            </div>
          </div>
        </div>
      </div>

      {moving && <MoveDialog move={moving} date={date} business={business} team={several ? team : []} onClose={() => { setMoving(null); setGhost(null) }} onSaved={async () => { await load(); setMoving(null); setGhost(null) }} />}
      {adding && <AddDialog kind={adding} date={date} business={business} services={services} team={team} person={chosen} onClose={() => setAdding(null)} onSaved={(d) => { setAdding(null); setDate(d); if (mondayOf(d) === week) void load() }} />}
      {selected && <BookingDialog key={selected.id} booking={selected} business={business} team={team} onClose={() => setOpenId(null)} onSaved={(d) => { setOpenId(null); if (d) setDate(d); if (!d || mondayOf(d) === week) void load() }} />}
    </>
  )
}

function MoveDialog({ move: { booking: b, minute, laneId }, date, business, team, onClose, onSaved }: { move: Move; date: string; business: Business; team: Staff[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const person = team.find((s) => s.id === laneId)
  async function save() {
    setBusy(true); setError(null)
    try {
      await api(`/bookings/${b.id}`, 'PATCH', { startsAt: zonedToUtc(date, minute, business.timezone).toISOString(), staffId: person?.id })
      await onSaved()
    } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  return (
    <Dialog title={t('moveTitle')} closeLabel={t('close')} onClose={onClose}>
      <p className="font-semibold">{b.kind === 'block' ? b.note || t('blocked') : b.customerName}</p>
      <p className="mt-1 text-lg tabular-nums">{clock(localMinute(new Date(b.startsAt), business.timezone))} → <b>{clock(minute)}</b>{person && person.id !== b.staffId && ` · ${person.name}`}</p>
      {b.customerEmail && minute !== localMinute(new Date(b.startsAt), business.timezone) && <p className="mt-2 text-soft">{t('moveEmails')}</p>}
      <div className="mt-5 grid gap-2.5">
        <ErrorText code={error} locale={locale} />
        <button type="button" disabled={busy} className="btn-main" onClick={save}>{t('move')}</button>
        <button type="button" className="btn-soft" onClick={onClose}>{t('cancel')}</button>
      </div>
    </Dialog>
  )
}

function AddDialog({ kind, date, business, services, team, person, onClose, onSaved }: {
  kind: 'booking' | 'block'; date: string; business: Business; services: Service[]; team: Staff[]; person: string | null; onClose: () => void; onSaved: (date: string) => void
}) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState(services.length === 1 ? 1 : 0)
  const [busy, setBusy] = useState(false)
  const [client, setClient] = useState({ name: '', phone: '', email: '' })
  const [weeks, setWeeks] = useState('')
  const [skipped, setSkipped] = useState<{ date: string; days: string[] } | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const f = Object.fromEntries(form) as Record<string, string>
    const at = (time: string) => zonedToUtc(f.date, toMinute(time), business.timezone).toISOString()
    if (kind === 'block' && f.end !== '00:00' && f.end <= f.time) return setError('ends_before')
    if (form.getAll('serviceId').length > MAX_SERVICES) return setError('many_services')
    setBusy(true); setError(null)
    try {
      const repeat = weeks ? { weeks: Number(weeks), times: Number(f.times) } : undefined
      const made = await api<{ skipped: string[] }>('/bookings', 'POST', kind === 'block'
        ? { repeat, kind, staffId: f.staffId, startsAt: at(f.time), endsAt: at(f.end === '00:00' ? '24:00' : f.end), note: f.note }
        : { repeat, kind, staffId: f.staffId, serviceIds: form.getAll('serviceId'), startsAt: at(f.time), name: f.name, email: f.email, phone: f.phone, note: f.note })
      if (made.skipped.length) setSkipped({ date: f.date, days: made.skipped })
      else onSaved(f.date)
    } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  const title = t(kind === 'block' ? 'blockTime' : 'newBooking')
  if (skipped) {
    return (
      <Dialog title={title} closeLabel={t('close')} onClose={() => onSaved(skipped.date)}>
        <div role="status"><p>{t('repeatDone')}</p><ul className="mt-3 grid gap-1 font-semibold">{skipped.days.map((d) => <li key={d} className="first-letter:uppercase">{longDay(d, locale)}</li>)}</ul></div>
        <button type="button" className="btn-main mt-5 w-full" onClick={() => onSaved(skipped.date)}>{t('close')}</button>
      </Dialog>
    )
  }
  return (
    <Dialog title={title} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {kind === 'booking' && (
          <>
            <div>
              <Field label={area(business.area).client[locale]}>{(id) => <input id={id} name="name" required maxLength={80} autoComplete="off" value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} className="field" />}</Field>
              <KnownClients name={client.name} onPick={setClient} />
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t('services')}</legend>
              <div className="max-h-52 overflow-y-auto rounded-lg border border-line px-3">
                {services.map((s) => (
                  <label key={s.id} className="flex min-h-11 items-center gap-3">
                    <input type="checkbox" name="serviceId" value={s.id} required={!count} defaultChecked={services.length === 1} onChange={(e) => setCount((n) => n + (e.target.checked ? 1 : -1))} className="size-5 shrink-0 accent-accent" />
                    <span className="min-w-0 break-words">{s.name} <span className="text-soft">· {s.durationMinutes} {t('min')}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <PersonField team={team} value={person} />
        <Field label={t('day')}>{(id) => <input id={id} name="date" type="date" required defaultValue={date} className="field" />}</Field>
        <div className={kind === 'block' ? 'grid grid-cols-2 gap-3' : ''}>
          <Field label={t('time')}>{(id) => <input id={id} name="time" type="time" required defaultValue="09:00" className="field" />}</Field>
          {kind === 'block' && <Field label={t('until')}>{(id) => <input id={id} name="end" type="time" required defaultValue="10:00" className="field" />}</Field>}
        </div>
        <div className={weeks ? 'grid gap-4 sm:grid-cols-2 sm:gap-3' : ''}>
          <Field label={t('repeat')}>{(id) => <select id={id} value={weeks} onChange={(e) => setWeeks(e.target.value)} className="field"><option value="">{t('repeatNo')}</option>{REPEAT_WEEKS.map((n) => <option key={n} value={n}>{t(`repeat${n}`)}</option>)}</select>}</Field>
          {weeks && <Field label={t('repeatTimes')}>{(id) => <input id={id} name="times" type="number" inputMode="numeric" required min={2} max={MAX_REPEAT} defaultValue={8} className="field" />}</Field>}
        </div>
        {kind === 'booking' && (
          <>
            <Field label={t('phone')} hint={t('optional')}>{(id) => <input id={id} name="phone" type="tel" maxLength={40} autoComplete="off" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} className="field" />}</Field>
            <Field label={t('email')} hint={t('optional')}>{(id) => <input id={id} name="email" type="email" autoComplete="off" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} className="field" />}</Field>
          </>
        )}
        <Field label={t('note')} hint={t('optional')}>{(id) => <input id={id} name="note" maxLength={500} className="field" />}</Field>
        <ErrorText code={error} locale={locale} />
        <button disabled={busy} className="btn-main">{t('add')}</button>
      </form>
    </Dialog>
  )
}

/** While the name is being written, the clients it may be. Picking one fills in the phone and email. */
function KnownClients({ name, onPick }: { name: string; onPick: (client: { name: string; phone: string; email: string }) => void }) {
  const { t } = useText()
  const [found, setFound] = useState<{ query: string; list: Customer[] }>({ query: '', list: [] })
  const [picked, setPicked] = useState('')
  const query = name.trim()
  const wanted = query.length > 1 && name !== picked
  useEffect(() => {
    if (!wanted) return
    let live = true
    // Only a help: without it, the name can still be written.
    const timer = setTimeout(() => api<{ customers: Customer[] }>('/customers', 'POST', { query }).then(({ customers }) => { if (live) setFound({ query, list: customers.slice(0, 4) }) }).catch(() => {}), 250)
    return () => { live = false; clearTimeout(timer) }
  }, [query, wanted])
  if (!wanted || !found.list.length || !query.startsWith(found.query)) return null
  return (
    <ul aria-label={t('knownClients')} className="mt-1.5 divide-y divide-line rounded-lg border border-line">
      {found.list.map((c) => (
        <li key={`${c.email}|${c.name}|${c.phone}`}>
          <button type="button" className="min-h-11 w-full px-3 py-2 text-left hover:bg-tint" onClick={() => { setPicked(c.name); onPick({ name: c.name, phone: c.phone, email: c.email }) }}>
            <b className="font-semibold">{c.name}</b> <span className="text-sm break-all text-soft">{c.phone || c.email}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function PersonField({ team, value }: { team: Staff[]; value: string | null }) {
  const { t } = useText()
  if (team.length < 2) return null
  return <Field label={t('person')}>{(id) => <select id={id} name="staffId" defaultValue={value ?? team[0].id} className="field">{team.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field>
}

function BookingDialog({ booking: b, business, team, onClose, onSaved }: { booking: Booking; business: Business; team: Staff[]; onClose: () => void; onSaved: (date?: string) => void }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<'view' | 'move' | 'cancel'>('view')
  const start = new Date(b.startsAt)
  const day = localDate(start, business.timezone)
  const chat = b.status === 'confirmed' && whatsapp(b.customerPhone, business.timezone, reminderText({ name: b.customerName, business: business.name, service: b.serviceName, date: day, time: clock(localMinute(start, business.timezone)) }, business.locale))
  // Cancelling one booking of a series can also cancel the ones after it.
  const cancelButtons = (one: 'cancelBooking' | 'unblock') => b.seriesId ? (
    <>
      <button type="button" disabled={busy} className="btn-danger" onClick={() => save({ status: 'cancelled' })}>{t('cancelOnlyThis')}</button>
      <button type="button" disabled={busy} className="btn-danger" onClick={() => save({ status: 'cancelled', following: true })}>{t('cancelFollowing')}</button>
    </>
  ) : <button type="button" disabled={busy} className="btn-danger" onClick={() => save({ status: 'cancelled' })}>{t(one)}</button>

  async function save(patch: object, date?: string) {
    setBusy(true); setError(null)
    try { await api(`/bookings/${b.id}`, 'PATCH', patch); onSaved(date) } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  return (
    <Dialog title={b.kind === 'block' ? b.note || t('blocked') : b.customerName || t('erased')} closeLabel={t('close')} onClose={onClose}>
      <p className="font-semibold first-letter:uppercase">{longDay(day, locale)}, {clock(localMinute(start, business.timezone))}–{clock(localMinute(new Date(b.endsAt), business.timezone))}</p>
      {team.length > 1 && <p>{team.find((s) => s.id === b.staffId)?.name ?? t('leftTeam')}</p>}
      {b.kind === 'booking' && (
        <div className="mt-2 grid gap-1">
          <p>{b.serviceName}{b.priceCents > 0 && ` · ${money(b.priceCents, locale)}`}</p>
          <p className="text-soft">{t(b.status)} · {t(b.source)}{b.seriesId && ` · ${t('repeats')}`}</p>
          {b.customerPhone && <a className="w-fit py-1.5 text-accent underline underline-offset-4" href={`tel:${b.customerPhone}`}>{b.customerPhone}</a>}
          {b.customerEmail && <a className="w-fit py-1.5 break-all text-accent underline underline-offset-4" href={`mailto:${b.customerEmail}`}>{b.customerEmail}</a>}
          {b.note && <p className="mt-1 rounded-lg bg-page p-3 break-words">{b.note}</p>}
        </div>
      )}
      <div className="mt-5 grid gap-2.5">
        <ErrorText code={error} locale={locale} />
        {b.kind === 'block' ? cancelButtons('unblock')
          : step === 'move' ? (
            <form className="grid gap-4" onSubmit={(e) => {
              e.preventDefault()
              const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
              void save({ staffId: f.staffId, startsAt: zonedToUtc(f.date, toMinute(f.time), business.timezone).toISOString() }, f.date)
            }}>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('day')}>{(id) => <input id={id} name="date" type="date" required defaultValue={day} className="field" />}</Field>
                <Field label={t('time')}>{(id) => <input id={id} name="time" type="time" required defaultValue={clock(localMinute(start, business.timezone))} className="field" />}</Field>
              </div>
              <PersonField team={team} value={b.staffId} />
              <button disabled={busy} className="btn-main">{t('save')}</button>
            </form>
          ) : step === 'cancel' ? (
            <>
              <p>{t(b.customerEmail ? 'confirmCancel' : 'confirmCancelNoEmail')}</p>
              {cancelButtons('cancelBooking')}
            </>
          ) : (
            <>
              {b.status === 'confirmed' ? (
                <>
                  <button type="button" disabled={busy} className="btn-main" onClick={() => save({ status: 'done' })}>{t('markDone')}</button>
                  <button type="button" className="btn-soft" onClick={() => setStep('move')}>{t('move')}</button>
                  {chat && start > new Date() && <a className="btn-soft" href={chat} target="_blank" rel="noreferrer">{t('whatsappReminder')}</a>}
                  <button type="button" disabled={busy} className="btn-soft" onClick={() => save({ status: 'no_show' })}>{t('noShow')}</button>
                </>
              ) : <button type="button" disabled={busy} className="btn-soft" onClick={() => save({ status: 'confirmed' })}>{t('reopen')}</button>}
              <button type="button" className="btn-danger" onClick={() => setStep('cancel')}>{t('cancelBooking')}</button>
            </>
          )}
      </div>
    </Dialog>
  )
}
