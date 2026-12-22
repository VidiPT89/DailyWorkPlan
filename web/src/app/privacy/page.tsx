import type { Metadata } from 'next'
import { PrivacyText } from '@/components/PrivacyText'

export const metadata: Metadata = { title: 'Privacy' }
export default function Page() { return <PrivacyText /> }
