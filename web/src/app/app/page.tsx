import { redirect } from 'next/navigation'
import { Dashboard } from '@/components/Dashboard'
import { currentBusiness } from '@/lib/auth'
import { closuresOf, listHours, listServices } from '@/lib/bookings'
import { listImages } from '@/lib/images'
import { listStaff } from '@/lib/staff'

export const metadata = { robots: { index: false } }

export default async function Page() {
  const business = await currentBusiness()
  if (!business) redirect('/login')
  const [services, hours, closures, images, team] = await Promise.all([listServices(business.id), listHours(business.id), closuresOf(business), listImages(business.id), listStaff(business.id)])
  return <Dashboard initial={{ business, services, hours, closures, images, team }} />
}
