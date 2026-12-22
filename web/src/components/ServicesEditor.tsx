'use client'
import { useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import { money } from '@/lib/i18n'
import type { Service } from '@/lib/types'
import { Dialog, ErrorText, Field, useText } from './ui'

export function ServicesEditor({ services, onChange }: { services: Service[]; onChange: (s: Service[]) => void }) {
  const { t, locale } = useText()
  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t('services')}</h1>
        <button type="button" className="btn-main" onClick={() => setEditing('new')}>{t('addService')}</button>
      </div>
      {services.length === 0 ? <p className="mt-6 text-soft">{t('noServices')}</p> : (
        <ul className="card mt-6 divide-y divide-line">
          {services.map((s) => (
            <li key={s.id} className="flex items-center gap-4 px-4 py-3">
              <span className="min-w-0 flex-1 font-semibold break-words">{s.name}<span className="block text-sm font-normal text-soft">{s.durationMinutes} {t('min')}{!s.active && ` · ${t('hidden')}`}</span></span>
              <span className="tabular-nums">{s.priceCents ? money(s.priceCents, locale) : <span className="text-sm text-soft">{t('free')}</span>}</span>
              <button type="button" className="btn-soft" aria-label={`${t('edit')} ${s.name}`} onClick={() => setEditing(s)}>{t('edit')}</button>
            </li>
          ))}
        </ul>
      )}
      {editing && <ServiceDialog service={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
        onSaved={(saved, removed) => {
          onChange(removed ? services.filter((s) => s.id !== removed) : services.some((s) => s.id === saved!.id) ? services.map((s) => (s.id === saved!.id ? saved! : s)) : [...services, saved!])
          setEditing(null)
        }} />}
    </>
  )
}

function ServiceDialog({ service, onClose, onSaved }: { service: Service | null; onClose: () => void; onSaved: (s: Service | null, removed?: string) => void }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(null)
    try { await action() } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const data = { name: f.get('name'), durationMinutes: Number(f.get('minutes')), priceCents: Math.round(Number(f.get('price')) * 100), active: f.get('active') === 'on' }
    void run(async () => onSaved((await api<{ service: Service }>(service ? `/services/${service.id}` : '/services', service ? 'PUT' : 'POST', data)).service))
  }
  return (
    <Dialog title={service?.name ?? t('addService')} closeLabel={t('close')} onClose={onClose}>
      {removing ? (
        <div className="grid gap-4">
          <p>{t('confirmRemove')}</p>
          <ErrorText code={error} locale={locale} />
          <button type="button" disabled={busy} className="btn-danger" onClick={() => run(async () => { await api(`/services/${service!.id}`, 'DELETE'); onSaved(null, service!.id) })}>{t('remove')}</button>
          <button type="button" className="btn-soft" onClick={() => setRemoving(false)}>{t('cancel')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t('name')}>{(id) => <input id={id} name="name" required maxLength={80} defaultValue={service?.name} className="field" />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('duration')}>{(id) => <input id={id} name="minutes" type="number" inputMode="numeric" required min={5} max={720} step={5} defaultValue={service?.durationMinutes ?? 30} className="field" />}</Field>
            <Field label={t('price')}>{(id) => <input id={id} name="price" type="number" inputMode="decimal" required min={0} max={10000} step="0.01" defaultValue={(service?.priceCents ?? 0) / 100} className="field" />}</Field>
          </div>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="active" defaultChecked={service?.active ?? true} className="size-5 accent-accent" />{t('visible')}</label>
          <ErrorText code={error} locale={locale} />
          <button disabled={busy} className="btn-main">{t('save')}</button>
          {service && <button type="button" className="btn-danger" onClick={() => setRemoving(true)}>{t('remove')}</button>}
        </form>
      )}
    </Dialog>
  )
}
