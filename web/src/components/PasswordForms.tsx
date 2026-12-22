'use client'
import Link from 'next/link'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api, codeOf } from '@/lib/client'
import { ErrorText, Field, Logo, SettingsButton, useText } from './ui'

function Shell({ text, children }: { text: string; children: ReactNode }) {
  const { t } = useText()
  return (
    <div className="mx-auto max-w-md px-4 pb-10">
      <header className="flex items-center justify-between py-4"><Link href="/"><Logo /></Link><SettingsButton /></header>
      <main className="pt-6">
        <h1 className="text-4xl font-extrabold">{t('forgotTitle')}</h1>
        <p className="mt-3 text-soft">{text}</p>
        {children}
      </main>
    </div>
  )
}

export function ForgotForm() {
  const { t, locale } = useText()
  const [state, setState] = useState<{ error: string | null; busy: boolean; sent: boolean }>({ error: null, busy: false, sent: false })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = new FormData(event.currentTarget).get('email')
    setState({ error: null, busy: true, sent: false })
    try { await api('/auth/forgot', 'POST', { email, locale }); setState({ error: null, busy: false, sent: true }) } catch (e) { setState({ error: codeOf(e), busy: false, sent: false }) }
  }
  return (
    <Shell text={t('forgotText')}>
      {state.sent ? <p role="status" className="card mt-7 p-5 font-semibold">{t('linkSent')}</p> : (
        <form onSubmit={submit} className="mt-7 grid gap-5">
          <Field label={t('email')}>{(id) => <input id={id} name="email" type="email" required autoComplete="email" className="field" />}</Field>
          <ErrorText code={state.error} locale={locale} />
          <button disabled={state.busy} className="btn-main">{t('sendLink')}</button>
        </form>
      )}
      <Link href="/login" className="mt-6 inline-block py-2 font-semibold text-accent underline underline-offset-4">{t('login')}</Link>
    </Shell>
  )
}

export function ResetForm({ token }: { token: string }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password')
    setBusy(true); setError(null)
    try { await api('/auth/reset', 'POST', { token, password }); window.location.assign('/app') } catch (e) { setError(codeOf(e)); setBusy(false) }
  }
  return (
    <Shell text={t('resetText')}>
      <form onSubmit={submit} className="mt-7 grid gap-5">
        <Field label={t('password')} hint={t('passwordHint')}>{(id) => <input id={id} name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="field" />}</Field>
        <ErrorText code={error} locale={locale} />
        <button disabled={busy} className="btn-main">{t('save')}</button>
      </form>
      {error === 'link_expired' && <Link href="/forgot" className="btn-soft mt-4">{t('sendLink')}</Link>}
    </Shell>
  )
}
