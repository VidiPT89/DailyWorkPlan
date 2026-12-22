'use client'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import { readContacts, whatsapp, type Contact } from '@/lib/contacts'
import { intl, money } from '@/lib/i18n'
import { MAX_IMPORT } from '@/lib/rules'
import type { Business, Customer, CustomerDetail } from '@/lib/types'
import { Dialog, ErrorText, Field, useText } from './ui'

const who = ({ name, email, phone }: Customer) => ({ name, email, phone })

export function Clients({ business }: { business: Business }) {
  const { t, locale } = useText()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ query: string; list: Customer[]; more: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Customer | null>(null)
  const [importing, setImporting] = useState(false)
  const [round, setRound] = useState(0)

  const load = useCallback(async (text: string, live: () => boolean) => {
    try {
      const { customers, more } = await api<{ customers: Customer[]; more: boolean }>('/customers', 'POST', { query: text })
      if (live()) { setFound({ query: text, list: customers, more }); setError(null) }
    } catch (e) { if (live()) setError(codeOf(e)) }
  }, [])
  // Searches while typing, after a short pause.
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => void load(query.trim(), () => live), query ? 250 : 0)
    return () => { live = false; clearTimeout(timer) }
  }, [query, load, round])

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t('clients')}</h1>
          <p className="mt-1 text-soft">{t('clientsText')}</p>
        </div>
        <button type="button" className="btn-soft" onClick={() => setImporting(true)}>{t('importClients')}</button>
      </div>
      <div className="mt-5 max-w-md"><Field label={t('findClient')}>{(id) => <input id={id} type="search" maxLength={200} value={query} onChange={(e) => setQuery(e.target.value)} className="field" />}</Field></div>
      <div className="mt-5" aria-live="polite">
        <ErrorText code={error} locale={locale} />
        {!found ? !error && <p className="text-soft">{t('loading')}</p> : found.list.length === 0 ? <p className="text-soft">{t(found.query ? 'noClients' : 'noClientsYet')}</p> : (
          <ul className="card divide-y divide-line">
            {found.list.map((c) => (
              <li key={`${c.email}|${c.name}|${c.phone}`}>
                <button type="button" onClick={() => setOpen(c)} className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-tint">
                  <span className="min-w-0 break-words"><b className="font-semibold">{c.name}</b><span className="block text-sm text-soft">{[c.phone, c.email].filter(Boolean).join(' · ')}</span></span>
                  <span className="shrink-0 text-sm text-soft tabular-nums">{c.bookings} {t(c.bookings === 1 ? 'booking' : 'bookings')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {found?.more && <p className="mt-3 text-sm text-soft">{t('moreClients')}</p>}
      </div>
      {importing && <ImportDialog onClose={() => { setImporting(false); setRound((n) => n + 1) }} />}
      {open && <ClientDialog key={open.email + open.name} client={open} business={business} onClose={() => setOpen(null)}
        onErased={() => { setFound((f) => f && { ...f, list: f.list.filter((c) => c !== open) }); setOpen(null) }} />}
    </>
  )
}

/** Files saved by Excel are often not in UTF-8. */
async function textOf(file: File) {
  const bytes = await file.arrayBuffer()
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('windows-1252').decode(bytes) }
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useText()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<number | null>(null)
  const list = useMemo<Contact[]>(() => readContacts(text), [text])
  async function run() {
    setBusy(true); setError(null)
    try {
      let total = 0
      for (let i = 0; i < list.length; i += MAX_IMPORT) total += (await api<{ added: number }>('/customers/import', 'POST', { clients: list.slice(i, i + MAX_IMPORT) })).added
      setAdded(total)
    } catch (e) { setError(codeOf(e)) } finally { setBusy(false) }
  }
  return (
    <Dialog title={t('importClients')} closeLabel={t('close')} onClose={onClose}>
      {added !== null ? (
        <div className="grid gap-5"><p role="status" className="text-lg">{t('importDone')} <b>{added}</b></p><button type="button" className="btn-main" onClick={onClose}>{t('close')}</button></div>
      ) : (
        <div className="grid gap-4">
          <p>{t('importText')}</p>
          <Field label={t('importFile')}>{(id) => <input id={id} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-line file:bg-card file:px-4 file:font-semibold file:text-ink"
            onChange={async (e) => { const file = e.target.files?.[0]; if (file) setText(await textOf(file)) }} />}</Field>
          <Field label={t('importPaste')}>{(id) => <textarea id={id} rows={4} value={text} onChange={(e) => setText(e.target.value)} className="field py-2 text-sm" />}</Field>
          <div aria-live="polite">
            {text.trim() && (list.length === 0 ? <p>{t('importNone')}</p> : (
              <>
                <p className="font-semibold">{t('importFound')}: {list.length}</p>
                <ul className="mt-1 divide-y divide-line text-sm">{list.slice(0, 4).map((c) => <li key={`${c.email}|${c.name}|${c.phone}`} className="py-1.5 break-words">{c.name} <span className="text-soft">{[c.phone, c.email].filter(Boolean).join(' · ')}</span></li>)}{list.length > 4 && <li className="py-1.5 text-soft">…</li>}</ul>
              </>
            ))}
          </div>
          <p className="text-sm text-soft">{t('importRights')}</p>
          <ErrorText code={error} locale={locale} />
          <button type="button" disabled={busy || !list.length} className="btn-main" onClick={run}>{t('importNow')}</button>
        </div>
      )}
    </Dialog>
  )
}

function ClientDialog({ client, business, onClose, onErased }: { client: Customer; business: Business; onClose: () => void; onErased: () => void }) {
  const { t, locale } = useText()
  const [detail, setDetail] = useState<CustomerDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [erasing, setErasing] = useState(false)
  useEffect(() => {
    let live = true
    api<CustomerDetail>('/customers/detail', 'POST', who(client)).then((d) => live && setDetail(d)).catch((e) => live && setError(codeOf(e)))
    return () => { live = false }
  }, [client])
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(null); setSaved(false)
    try { await action() } catch (e) { setError(codeOf(e)) } finally { setBusy(false) }
  }
  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const note = new FormData(event.currentTarget).get('note')
    void run(async () => { await api('/customers/note', 'PUT', { ...who(client), note }); setSaved(true) })
  }
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api<object>('/customers/export', 'POST', who(client)), null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: 'client-data.json' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  })
  const when = (iso: string) => new Intl.DateTimeFormat(intl(locale), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: business.timezone }).format(new Date(iso))
  const chat = whatsapp(client.phone, business.timezone)
  const missed = detail?.bookings.filter((b) => b.status === 'no_show').length ?? 0
  if (erasing) {
    return (
      <Dialog title={client.name} closeLabel={t('close')} onClose={onClose}>
        <div className="grid gap-4">
          <p>{t('confirmErase')}</p>
          <ErrorText code={error} locale={locale} />
          <button type="button" disabled={busy} className="btn-danger" onClick={() => run(async () => { await api('/customers/erase', 'POST', who(client)); onErased() })}>{t('eraseData')}</button>
          <button type="button" className="btn-soft" onClick={() => { setErasing(false); setError(null) }}>{t('cancel')}</button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title={client.name} closeLabel={t('close')} onClose={onClose}>
      <div className="grid gap-5">
        {(client.phone || client.email) && (
          <div className="grid justify-items-start">
            {client.phone && <a className="py-1.5 text-accent underline underline-offset-4" href={`tel:${client.phone}`}>{client.phone}</a>}
            {chat && <a className="py-1.5 text-accent underline underline-offset-4" href={chat} target="_blank" rel="noreferrer">{t('whatsapp')}</a>}
            {client.email && <a className="py-1.5 break-all text-accent underline underline-offset-4" href={`mailto:${client.email}`}>{client.email}</a>}
          </div>
        )}
        <ErrorText code={error} locale={locale} />
        {!detail ? !error && <p className="text-soft">{t('loading')}</p> : (
          <>
            <form onSubmit={saveNote} onChange={() => setSaved(false)} className="grid gap-2">
              <Field label={t('privateNote')}>{(id) => <textarea id={id} name="note" rows={2} maxLength={1000} defaultValue={detail.note} className="field py-2" />}</Field>
              <p className="text-sm text-soft">{t('privateNoteHint')}</p>
              <div className="flex items-center gap-4"><button disabled={busy} className="btn-soft">{t('save')}</button><span role="status" className="font-semibold text-accent">{saved && t('saved')}</span></div>
            </form>
            <section>
              <h3 className="font-bold">{t('history')}{missed > 0 && <span className="font-normal text-soft"> · {t('noShows')}: {missed}</span>}</h3>
              {detail.bookings.length === 0 && <p className="mt-1 text-soft">0 {t('bookings')}</p>}
              <ul className="mt-1 max-h-64 divide-y divide-line overflow-y-auto" tabIndex={0} aria-label={t('history')}>
                {detail.bookings.map((b) => (
                  <li key={b.id} className="flex justify-between gap-4 py-2.5">
                    <span className="min-w-0 break-words">{b.serviceName}<span className="block text-sm text-soft">{when(b.startsAt)} · {t(b.status)}</span></span>
                    {b.priceCents > 0 && <span className="shrink-0 tabular-nums">{money(b.priceCents, locale)}</span>}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="font-bold">{t('dataRequest')}</h3>
              <p className="mt-1 text-sm text-soft">{t('clientDataText')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} className="btn-soft" onClick={download}>{t('exportData')}</button>
                <button type="button" disabled={busy} className="btn-danger" onClick={() => { setError(null); setErasing(true) }}>{t('eraseData')}</button>
              </div>
            </section>
          </>
        )}
      </div>
    </Dialog>
  )
}
