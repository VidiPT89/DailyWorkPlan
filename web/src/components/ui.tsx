'use client'
import Image from 'next/image'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import logo from '@/assets/logo.png'
import { errorKey, translate, type Key, type Locale } from '@/lib/i18n'

export type Theme = 'system' | 'light' | 'dark'
type Prefs = { chosen: Locale | null; guess: Locale; theme: Theme; setLocale: (l: Locale) => void; setTheme: (t: Theme) => void }
const Context = createContext<Prefs | null>(null)

const remember = (name: string, value: string) => { document.cookie = `${name}=${value};path=/;max-age=31536000;samesite=lax` }

export function PrefsProvider({ locale, guess, theme, children }: { locale: Locale | null; guess: Locale; theme: Theme; children: ReactNode }) {
  const router = useRouter()
  const [prefs, set] = useState({ chosen: locale, theme })
  return (
    <Context.Provider value={{
      ...prefs, guess,
      setLocale: (chosen) => { remember('dwp_locale', chosen); document.documentElement.lang = chosen; set((p) => ({ ...p, chosen })); router.refresh() },
      setTheme: (next) => {
        remember('dwp_theme', next)
        if (next === 'system') delete document.documentElement.dataset.theme
        else document.documentElement.dataset.theme = next
        set((p) => ({ ...p, theme: next }))
      },
    }}>{children}</Context.Provider>
  )
}

/** A page may suggest a language (a business page uses the owner's). The visitor's own choice always wins. */
export function useText(fallback?: Locale) {
  const prefs = useContext(Context)!
  const locale = prefs.chosen ?? fallback ?? prefs.guess
  return { ...prefs, locale, t: (key: Key) => translate(locale, key) }
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}{hint && <span className="font-normal text-soft"> ({hint})</span>}</label>
      {children(id)}
    </div>
  )
}

export function ErrorText({ code, locale }: { code: string | null; locale: Locale }) {
  return <p role="alert" className="text-sm font-medium text-danger empty:hidden">{code && translate(locale, errorKey(code))}</p>
}

/** Takes the focus when it appears, so that a screen reader says what has just happened. */
export function ResultHeading({ level: Tag, className, children }: { level: 'h1' | 'h2'; className: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return <Tag ref={ref} tabIndex={-1} className={`outline-none ${className}`}>{children}</Tag>
}

export function Heading({ title, text }: { title: string; text?: string }) {
  return <div><h2 className="text-xl font-bold">{title}</h2>{text && <p className="mt-1 max-w-[60ch] text-soft">{text}</p>}</div>
}

export function Dialog({ title, onClose, closeLabel, children }: { title: string; onClose: () => void; closeLabel: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}
      className="m-auto max-h-[92dvh] w-[min(28rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-card text-ink">
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={id} className="pt-1.5 text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-2xl text-soft hover:bg-tint">×</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="flex rounded-lg border border-line p-1">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
            className={`min-h-10 flex-1 rounded-md px-3 text-sm font-semibold ${v === value ? 'bg-accent text-accent-ink' : 'hover:bg-tint'}`}>{text}</button>
        ))}
      </div>
    </fieldset>
  )
}

export function PrefControls({ fallback }: { fallback?: Locale }) {
  const { t, locale, theme, setLocale, setTheme } = useText(fallback)
  return (
    <div className="grid gap-4">
      <Choice label={t('language')} value={locale} options={[['en', 'English'], ['pt', 'Português']]} onChange={setLocale} />
      <Choice label={t('appearance')} value={theme} options={[['system', t('system')], ['light', t('light')], ['dark', t('dark')]]} onChange={setTheme} />
    </div>
  )
}

export function SettingsButton({ fallback }: { fallback?: Locale }) {
  const { t } = useText(fallback)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('settings')} className="grid size-11 place-items-center rounded-lg hover:bg-tint">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.5" /><circle cx="8" cy="17" r="2.5" />
        </svg>
      </button>
      {open && <Dialog title={t('settings')} closeLabel={t('close')} onClose={() => setOpen(false)}><PrefControls fallback={fallback} /></Dialog>}
    </>
  )
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight">
      <Image src={logo} alt="" className="size-8" />
      DailyWorkPlan
    </span>
  )
}
