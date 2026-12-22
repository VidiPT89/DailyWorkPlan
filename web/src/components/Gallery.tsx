'use client'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '@/lib/i18n'
import type { Picture } from '@/lib/types'
import { useText } from './ui'

export function Gallery({ pictures, business, fallback }: { pictures: Picture[]; business: string; fallback: Locale }) {
  const { t } = useText(fallback)
  const [index, setIndex] = useState<number | null>(null)
  const alt = (i: number) => `${business}, ${t('photo').toLowerCase()} ${i + 1}`
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{t('photos')}</h2>
      <ul className="grid grid-cols-3 gap-1.5">
        {pictures.map((p, i) => (
          <li key={p.id} className={i === 0 ? 'col-span-3' : ''}>
            <button type="button" onClick={() => setIndex(i)} className={`relative block w-full overflow-hidden rounded-lg bg-tint ${i === 0 ? 'aspect-[3/2]' : 'aspect-square'}`}>
              <Image src={`/api/images/${p.id}`} alt={alt(i)} fill sizes={i === 0 ? '(min-width: 1024px) 420px, 100vw' : '(min-width: 1024px) 140px, 33vw'} className="object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {index !== null && <Viewer pictures={pictures} index={index} alt={alt(index)} onIndex={setIndex} fallback={fallback} />}
    </section>
  )
}

function Viewer({ pictures, index, alt, onIndex, fallback }: { pictures: Picture[]; index: number; alt: string; onIndex: (i: number | null) => void; fallback: Locale }) {
  const { t } = useText(fallback)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  const go = (by: number) => { const next = index + by; if (next >= 0 && next < pictures.length) onIndex(next) }
  const p = pictures[index]
  const control = 'grid size-12 place-items-center rounded-full bg-black/60 text-3xl text-white hover:bg-black'
  return (
    <dialog ref={ref} aria-label={t('photos')} onCancel={(e) => { e.preventDefault(); onIndex(null) }}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white">
      <div className="grid h-full place-items-center" onClick={(e) => { if (e.target === e.currentTarget) onIndex(null) }}>
        <Image key={p.id} src={`/api/images/${p.id}`} alt={alt} width={p.width} height={p.height} sizes="100vw" loading="eager" className="max-h-dvh w-auto max-w-full object-contain" />
      </div>
      <button type="button" aria-label={t('close')} onClick={() => onIndex(null)} className={`absolute top-3 right-3 ${control}`}>×</button>
      {index > 0 && <button type="button" aria-label={t('previous')} onClick={() => go(-1)} className={`absolute top-1/2 left-3 -translate-y-1/2 ${control}`}>‹</button>}
      {index < pictures.length - 1 && <button type="button" aria-label={t('next')} onClick={() => go(1)} className={`absolute top-1/2 right-3 -translate-y-1/2 ${control}`}>›</button>}
    </dialog>
  )
}
