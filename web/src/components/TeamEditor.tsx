'use client'
import { useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import type { Hours, Service, Staff } from '@/lib/types'
import { hoursOverlap, WeekFields } from './HoursEditor'
import { Dialog, ErrorText, Field, useText } from './ui'

type Props = { team: Staff[]; services: Service[]; hours: Hours[]; onChange: (s: Staff[]) => void }

export function TeamEditor({ team, services, hours, onChange }: Props) {
  const { t } = useText()
  const [editing, setEditing] = useState<Staff | 'new' | null>(null)
  if (editing) {
    return <PersonForm person={editing === 'new' ? null : editing} alone={team.length === 1} services={services} hours={hours}
      onClose={() => setEditing(null)} onSaved={(s) => { onChange(s); setEditing(null); window.scrollTo({ top: 0 }) }} />
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t('team')}</h1>
        <button type="button" className="btn-main" onClick={() => setEditing('new')}>{t('addPerson')}</button>
      </div>
      <p className="mt-1 max-w-[60ch] text-soft">{t('teamText')}</p>
      <ul className="card mt-6 divide-y divide-line">
        {team.map((s) => (
          <li key={s.id} className="flex items-center gap-4 px-4 py-3">
            <span className="min-w-0 flex-1 font-semibold break-words">{s.name}
              <span className="block text-sm font-normal text-soft">{[t(s.hours ? 'ownHours' : 'businessHours'), !s.active && t('notOnline')].filter(Boolean).join(' · ')}</span>
            </span>
            <button type="button" className="btn-soft" aria-label={`${t('edit')} ${s.name}`} onClick={() => setEditing(s)}>{t('edit')}</button>
          </li>
        ))}
      </ul>
    </>
  )
}

function PersonForm({ person, alone, services, hours, onClose, onSaved }: { person: Staff | null; alone: boolean; services: Service[]; hours: Hours[]; onClose: () => void; onSaved: (s: Staff[]) => void }) {
  const { t, locale } = useText()
  const [own, setOwn] = useState<Hours[] | null>(person?.hours ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  async function run(action: () => Promise<{ staff: Staff[] }>) {
    setBusy(true); setError(null)
    try { onSaved((await action()).staff) } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    if (own && hoursOverlap(own)) return setError('overlap')
    const does = f.getAll('does')
    const data = { name: f.get('name'), active: f.get('active') === 'on', skips: services.filter((s) => !does.includes(s.id)).map((s) => s.id), hours: own }
    void run(() => api(person ? `/staff/${person.id}` : '/staff', person ? 'PUT' : 'POST', data))
  }
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-8">
      <div>
        <button type="button" className="btn-soft" onClick={onClose}>‹ {t('back')}</button>
        <h1 className="mt-4 text-3xl font-extrabold break-words sm:text-4xl">{person?.name ?? t('addPerson')}</h1>
      </div>
      <div className="grid max-w-md gap-3">
        <Field label={t('name')}>{(id) => <input id={id} name="name" required maxLength={80} defaultValue={person?.name} className="field" />}</Field>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="active" defaultChecked={person?.active ?? true} className="size-5 shrink-0 accent-accent" />{t('takesOnline')}</label>
      </div>
      {services.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xl font-bold">{t('doesServices')}</legend>
          {services.map((s) => (
            <label key={s.id} className="flex min-h-11 w-fit items-center gap-3"><input type="checkbox" name="does" value={s.id} defaultChecked={!person?.skips.includes(s.id)} className="size-5 shrink-0 accent-accent" />{s.name}</label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-2 text-xl font-bold">{t('hours')}</legend>
        <div className="mb-4 flex flex-wrap gap-x-8">
          {([[false, 'businessHours'], [true, 'ownHours']] as const).map(([value, k]) => (
            <label key={k} className="flex min-h-11 items-center gap-3"><input type="radio" name="kind" checked={(own !== null) === value} onChange={() => setOwn(value ? (person?.hours ?? hours) : null)} className="size-5 accent-accent" />{t(k)}</label>
          ))}
        </div>
        {own && <WeekFields hours={own} onChange={setOwn} />}
      </fieldset>
      <div className="grid gap-3">
        {!removing && <ErrorText code={error} locale={locale} />}
        <div className="flex flex-wrap gap-3">
          <button disabled={busy} className="btn-main">{t('save')}</button>
          {person && !alone && <button type="button" className="btn-danger" onClick={() => { setError(null); setRemoving(true) }}>{t('remove')}</button>}
        </div>
      </div>
      {removing && person && (
        <Dialog title={person.name} closeLabel={t('close')} onClose={() => { setRemoving(false); setError(null) }}>
          <div className="grid gap-4">
            <p>{t('confirmRemovePerson')}</p>
            <ErrorText code={error} locale={locale} />
            <button type="button" disabled={busy} className="btn-danger" onClick={() => run(() => api(`/staff/${person.id}`, 'DELETE'))}>{t('remove')}</button>
          </div>
        </Dialog>
      )}
    </form>
  )
}
