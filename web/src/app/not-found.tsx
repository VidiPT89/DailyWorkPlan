'use client'
import Link from 'next/link'
import { useText } from '@/components/ui'

export default function NotFound() {
  const { t } = useText()
  return (
    <main className="grid min-h-dvh place-content-center gap-5 p-6 text-center">
      <h1 className="text-3xl font-bold">{t('notFound')}</h1>
      <Link href="/" className="btn-main">{t('home')}</Link>
    </main>
  )
}
