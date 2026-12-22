'use client'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { AREAS } from '@/lib/areas'
import { api, codeOf } from '@/lib/client'
import { ErrorText, Field, Logo, SettingsButton, useText } from './ui'

export function AuthForm({ mode, area }: { mode: 'login' | 'signup'; area?: string }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const signup = mode === 'signup'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError(null)
    try {
      await api(`/auth/${mode}`, 'POST', signup ? { ...data, locale, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : data)
      window.location.assign('/app')
    } catch (e) {
      setError(codeOf(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 pb-10">
      <header className="flex items-center justify-between py-4"><Link href="/"><Logo /></Link><SettingsButton /></header>
      <main className="pt-6">
        <h1 className="text-4xl font-extrabold">{t(signup ? 'start' : 'login')}</h1>
        <form onSubmit={submit} className="mt-7 grid gap-5">
          {signup && (
            <>
              <Field label={t('area')}>{(id) => (
                <select id={id} name="area" defaultValue={area} className="field">{AREAS.map((a) => <option key={a.id} value={a.id}>{a.label[locale]}</option>)}</select>
              )}</Field>
              <Field label={t('businessName')}>{(id) => <input id={id} name="businessName" required minLength={2} maxLength={80} autoComplete="organization" className="field" />}</Field>
            </>
          )}
          <Field label={t('email')}>{(id) => <input id={id} name="email" type="email" required autoComplete="email" className="field" />}</Field>
          <Field label={t('password')} hint={signup ? t('passwordHint') : undefined}>{(id) => (
            <input id={id} name="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? 'new-password' : 'current-password'} className="field" />
          )}</Field>
          <ErrorText code={error} locale={locale} />
          <button disabled={busy} className="btn-main">{t(signup ? 'start' : 'login')}</button>
        </form>
        {signup && <p className="mt-4 text-sm text-soft">{t('signupPrivacy')} <Link href="/privacy" className="underline underline-offset-4">{t('privacyPolicy')}</Link>.</p>}
        {!signup && <Link href="/forgot" className="mt-4 inline-block py-2 font-semibold text-accent underline underline-offset-4">{t('forgot')}</Link>}
        <p className="mt-6 text-soft">{t(signup ? 'haveAccount' : 'noAccount')}{' '}
          <Link href={signup ? '/login' : '/signup'} className="inline-block py-2 font-semibold text-accent underline underline-offset-4">{t(signup ? 'login' : 'start')}</Link>
        </p>
      </main>
    </div>
  )
}
