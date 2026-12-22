import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/AuthForm'
import { area } from '@/lib/areas'
import { currentBusiness } from '@/lib/auth'

export default async function Page({ searchParams }: PageProps<'/signup'>) {
  if (await currentBusiness()) redirect('/app')
  const picked = (await searchParams).area
  return <AuthForm mode="signup" area={typeof picked === 'string' ? area(picked).id : 'barber'} />
}
