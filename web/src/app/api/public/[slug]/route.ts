import { route } from '@/lib/http'
import { businessBySlug, publicPage } from '@/lib/public'

export const GET = route<{ slug: string }>(async (_, { slug }) => publicPage(await businessBySlug(slug)))
