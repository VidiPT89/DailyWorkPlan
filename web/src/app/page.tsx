import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { Landing } from '@/components/Landing'
import { currentBusiness } from '@/lib/auth'
import { samplePages } from '@/lib/public'

export default async function Page() {
  if (await currentBusiness()) redirect('/app')
  return <Landing intro={!(await cookies()).has('dwp_intro')} samples={await samplePages()} />
}
