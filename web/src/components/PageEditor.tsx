'use client'
import Image from 'next/image'
import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { api, codeOf } from '@/lib/client'
import { PALETTE } from '@/lib/palette'
import type { Business, Picture } from '@/lib/types'
import { ErrorText, Field, Heading, useText } from './ui'

type Props = { business: Business; images: Picture[]; onChange: (b: Business) => void; onImages: (i: Picture[]) => void }

export function PageEditor({ business, images, onChange, onImages }: Props) {
  const { t, locale } = useText()
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '')
  const link = `${origin}/${business.slug}`
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState<Picture['kind'] | null>(null)
  const [busy, setBusy] = useState(false)
  const gallery = images.filter((i) => i.kind === 'gallery')

  async function run(action: () => Promise<void>) {
    setError(null); setSaved(false); setBusy(true)
    try { await action() } catch (e) { setError(codeOf(e)) } finally { setBusy(false); setUploading(null) }
  }
  const save = (patch: object) => run(async () => { onChange((await api<{ business: Business }>('/business', 'PATCH', patch)).business); setSaved(true) })
  const upload = (kind: Picture['kind'], files: File[]) => run(async () => {
    setUploading(kind)
    // One at a time, so the gallery keeps the order in which the photos were chosen.
    for (const file of files) onImages((await api<{ images: Picture[] }>(`/images?kind=${kind}`, 'POST', file)).images)
  })
  const remove = (id: string) => run(async () => onImages((await api<{ images: Picture[] }>(`/images/${id}`, 'DELETE')).images))
  const shift = (index: number, by: number) => run(async () => {
    const order = gallery.map((g) => g.id)
    ;[order[index], order[index + by]] = [order[index + by], order[index]]
    onImages((await api<{ images: Picture[] }>('/images/order', 'PUT', order)).images)
  })

  return (
    <div className="grid grid-cols-1 gap-10">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t('page')}</h1>
        <p className="mt-1 text-soft">{t('pageText')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <p className="mr-2 rounded-lg bg-tint px-4 py-2.5 font-semibold break-all">{link}</p>
          <button type="button" className="btn-main" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setError('server') } }}>{t(copied ? 'copied' : 'copy')}</button>
          <a className="btn-soft" href={`/${business.slug}`} target="_blank" rel="noreferrer">{t('open')}</a>
        </div>
        {!business.phone && !business.contactEmail && <p className="mt-3 max-w-[60ch] font-medium text-now">{t('noContact')}</p>}
        <div className="mt-3"><ErrorText code={error} locale={locale} /></div>
      </div>

      <section className="flex flex-wrap items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/public/${business.slug}/qr`} alt={t('qr')} width={128} height={128} className="rounded-xl border border-line bg-white" />
        <div className="min-w-0 flex-1 basis-60">
          <Heading title={t('qr')} text={t('qrText')} />
          <a className="btn-soft mt-3" href={`/api/public/${business.slug}/qr`} download={`${business.slug}-qr.png`}>{t('download')}</a>
        </div>
      </section>

      <section>
        <Heading title={t('colour')} />
        <div className="mt-3 flex flex-wrap gap-2">
          {PALETTE.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === business.accent} disabled={busy} onClick={() => save({ accent: c.id })}
              className={`flex min-h-11 items-center gap-2 rounded-full border px-3 font-semibold ${c.id === business.accent ? 'border-ink ring-1 ring-ink' : 'border-line bg-card hover:bg-tint'}`}>
              <span aria-hidden className="size-6 rounded-full" style={{ background: c.light }} />{c.name[locale]}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-[1fr_16rem]">
        {(['cover', 'logo'] as const).map((kind) => {
          const picture = images.find((i) => i.kind === kind)
          return (
            <div key={kind}>
              <Heading title={t(kind)} text={kind === 'cover' ? t('coverHint') : undefined} />
              <div className={`relative mt-3 grid place-items-center overflow-hidden rounded-xl border border-line bg-card ${kind === 'cover' ? 'aspect-[21/9]' : 'size-32'}`}>
                {picture && <Image src={`/api/images/${picture.id}`} alt={t(kind)} fill sizes={kind === 'cover' ? '640px' : '128px'} className={kind === 'cover' ? 'object-cover' : 'object-contain p-2'} />}
              </div>
              <div className="mt-3 flex gap-2">
                <Upload label={t(uploading === kind ? 'uploading' : picture ? 'replace' : 'upload')} name={t(kind)} disabled={busy} onFiles={(f) => upload(kind, f)} />
                {picture && <button type="button" disabled={busy} aria-label={`${t('remove')}: ${t(kind)}`} className="btn-danger" onClick={() => remove(picture.id)}>{t('remove')}</button>}
              </div>
            </div>
          )
        })}
      </section>

      <section>
        <Heading title={t('gallery')} text={t('galleryHint')} />
        {gallery.length > 0 && (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {gallery.map((g, i) => (
              <li key={g.id} className="overflow-hidden rounded-xl border border-line bg-card">
                <div className="relative aspect-square"><Image src={`/api/images/${g.id}`} alt={`${t('photo')} ${i + 1}`} fill sizes="(min-width: 640px) 240px, 50vw" className="object-cover" /></div>
                <div className="flex justify-between">
                  <button type="button" disabled={busy || i === 0} aria-label={`${t('moveLeft')}: ${t('photo')} ${i + 1}`} onClick={() => shift(i, -1)} className="grid size-11 place-items-center text-xl hover:bg-tint">‹</button>
                  <button type="button" disabled={busy} aria-label={`${t('remove')}: ${t('photo')} ${i + 1}`} onClick={() => remove(g.id)} className="grid size-11 place-items-center text-xl text-danger hover:bg-tint">×</button>
                  <button type="button" disabled={busy || i === gallery.length - 1} aria-label={`${t('moveRight')}: ${t('photo')} ${i + 1}`} onClick={() => shift(i, 1)} className="grid size-11 place-items-center text-xl hover:bg-tint">›</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4"><Upload label={t(uploading === 'gallery' ? 'uploading' : 'uploadMany')} name={t('gallery')} multiple disabled={busy} onFiles={(f) => upload('gallery', f)} /></div>
      </section>

      <form className="grid max-w-2xl gap-3" onChange={() => setSaved(false)} onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void save({ about: new FormData(e.currentTarget).get('about') }) }}>
        <Heading title={t('about')} />
        <Field label={t('aboutHint')}>{(id) => <textarea id={id} name="about" rows={5} maxLength={1000} defaultValue={business.about} className="field py-2" />}</Field>
        <div className="flex items-center gap-4"><button disabled={busy} className="btn-main">{t('save')}</button><span role="status" className="font-semibold text-accent">{saved && t('saved')}</span></div>
      </form>
    </div>
  )
}

function Upload({ label, name, multiple, disabled, onFiles }: { label: string; name: string; multiple?: boolean; disabled: boolean; onFiles: (f: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      {/* Listing JPEG makes iPhones convert HEIC photos before sending them. */}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden aria-label={name}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) onFiles(files) }} />
      <button type="button" className="btn-soft" disabled={disabled} aria-label={`${label}: ${name}`} onClick={() => input.current!.click()}>{label}</button>
    </>
  )
}
