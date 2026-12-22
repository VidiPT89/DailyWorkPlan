'use client'
import { useState } from 'react'
import { api, codeOf } from '@/lib/client'
import { span } from '@/lib/i18n'
import { BUFFER, MAX_DAYS, NOTICE } from '@/lib/rules'
import type { Business } from '@/lib/types'
import { ErrorText, Field, Heading, useText } from './ui'

/** Each choice is saved as soon as it is made. */
export function RulesEditor({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  const { t, locale } = useText()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const rules = [
    { key: 'minNotice', options: NOTICE, label: (v: number) => (v ? span(v) : t('noLimit')) },
    { key: 'cancelNotice', options: NOTICE, label: (v: number) => (v ? `${span(v)} ${t('before')}` : t('noLimit')) },
    { key: 'buffer', options: BUFFER, label: span },
    { key: 'maxDays', options: MAX_DAYS, label: (v: number) => `${v} ${t('days')}` },
  ] as const
  async function save(key: string, value: number | boolean) {
    setBusy(true); setError(null); setSaved(false)
    try { onChange((await api<{ business: Business }>('/business', 'PATCH', { [key]: value })).business); setSaved(true) } catch (e) { setError(codeOf(e)) } finally { setBusy(false) }
  }
  return (
    <section>
      <Heading title={t('rules')} text={t('rulesText')} />
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-2">
        {rules.map((r) => (
          <Field key={r.key} label={t(r.key)}>{(id) => (
            <select id={id} value={business[r.key]} disabled={busy} onChange={(e) => save(r.key, Number(e.target.value))} className="field">
              {r.options.map((v) => <option key={v} value={v}>{r.label(v)}</option>)}
            </select>
          )}</Field>
        ))}
      </div>
      <div className="mt-10"><Heading title={t('reminders')} text={t('remindersText')} /></div>
      <div className="mt-3 grid gap-1">
        {(['reminderDay', 'reminderHour', 'rebookEmail'] as const).map((k) => (
          <label key={k} className="flex min-h-11 w-fit items-center gap-3"><input type="checkbox" checked={business[k]} disabled={busy} className="size-5 accent-accent" onChange={(e) => save(k, e.target.checked)} />{t(k)}</label>
        ))}
      </div>
      <div className="mt-3 min-h-6"><span role="status" className="font-semibold text-accent">{saved && t('saved')}</span><ErrorText code={error} locale={locale} /></div>
    </section>
  )
}
