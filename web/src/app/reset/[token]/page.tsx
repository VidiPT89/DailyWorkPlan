import type { Metadata } from 'next'
import { ResetForm } from '@/components/PasswordForms'

export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

export default async function Page({ params }: PageProps<'/reset/[token]'>) {
  return <ResetForm token={(await params).token} />
}
