import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/AuthForm'
import { currentBusiness } from '@/lib/auth'

export default async function Page() {
  if (await currentBusiness()) redirect('/app')
  return <AuthForm mode="login" />
}
