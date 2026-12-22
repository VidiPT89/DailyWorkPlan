'use client'
import { useMemo, useState, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import type { Business } from '@/lib/types'
import { version } from '../../package.json'
import Link from 'next/link'
import { Credits } from './Credits'
import { Dialog, ErrorText, Field, PrefControls, useText } from './ui'

export function SettingsPanel({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const zones = useMemo(() => [...new Set([business.timezone, ...Intl.supportedValuesOf('timeZone')])].sort(), [business.timezone])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null); setSaved(false)
    try {
      onChange((await api<{ business: Business }>('/business', 'PATCH', Object.fromEntries(new FormData(event.currentTarget)))).business)
      setSaved(true)
    } catch (e) { setError(codeOf(e)) }
  }
  async function logout() {
    try { await api('/auth/logout', 'POST'); window.location.assign('/') } catch (e) { setError(codeOf(e)) }
  }

  return (
    <div className="grid max-w-2xl gap-9">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t('settings')}</h1>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t('businessDetails')}</h2>
        <form onSubmit={submit} onChange={() => setSaved(false)} className="grid gap-4">
          <Field label={t('businessName')}>{(id) => <input id={id} name="name" required minLength={2} maxLength={80} defaultValue={business.name} className="field" />}</Field>
          <Field label={t('phone')}>{(id) => <input id={id} name="phone" type="tel" maxLength={40} defaultValue={business.phone} className="field" />}</Field>
          <Field label={t('contactEmail')} hint={t('contactEmailHint')}>{(id) => <input id={id} name="contactEmail" type="email" maxLength={200} defaultValue={business.contactEmail} className="field" />}</Field>
          <Field label={t('address')}>{(id) => <input id={id} name="address" maxLength={200} defaultValue={business.address} className="field" />}</Field>
          <Field label={t('emailLanguage')}>{(id) => <select id={id} name="locale" defaultValue={business.locale} className="field"><option value="en">English</option><option value="pt">Português</option></select>}</Field>
          <Field label={t('timezone')} hint={t('timezoneHint')}>{(id) => <select id={id} name="timezone" defaultValue={business.timezone} className="field">{zones.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}</select>}</Field>
          <ErrorText code={error} locale={locale} />
          <div className="flex items-center gap-4"><button className="btn-main">{t('save')}</button><span role="status" className="font-semibold text-accent">{saved && t('saved')}</span></div>
        </form>
      </section>
      <PrefControls />
      <section>
        <h2 className="mb-3 text-xl font-bold">{t('account')}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-soft" onClick={logout}>{t('logout')}</button>
          <Link href="/forgot" className="btn-soft">{t('changePassword')}</Link>
          <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>{t('deleteAccount')}</button>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t('aboutApp')}</h2>
        <p className="text-soft">{t('version')} {version}</p>
        <Credits />
      </section>
      {deleting && <DeleteDialog onClose={() => setDeleting(false)} />}
    </div>
  )
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password')
    try { await api('/account', 'DELETE', { password }); window.location.assign('/') } catch (e) { setError(codeOf(e)) }
  }
  return (
    <Dialog title={t('deleteAccount')} closeLabel={t('close')} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <p>{t('deleteText')}</p>
        <Field label={t('password')}>{(id) => <input id={id} name="password" type="password" required autoComplete="current-password" className="field" />}</Field>
        <ErrorText code={error} locale={locale} />
        <button className="btn-danger">{t('deleteAccount')}</button>
      </form>
    </Dialog>
  )
}
