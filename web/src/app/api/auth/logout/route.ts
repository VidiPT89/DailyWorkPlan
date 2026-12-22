import { endSession } from '@/lib/auth'
import { route } from '@/lib/http'

export const POST = route(async (request) => endSession(request))
