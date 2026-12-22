/** Allowed values for the online booking rules, in minutes and days. The iOS app has the same lists. */
export const NOTICE = [0, 60, 120, 240, 720, 1440, 2880] as const
export const BUFFER = [0, 5, 10, 15, 20, 30, 45, 60] as const
export const MAX_DAYS = [14, 30, 60, 90, 180] as const
/** In one booking. */
export const MAX_SERVICES = 6
/** Bookings that repeat: weeks between them and how many. */
export const REPEAT_WEEKS = [1, 2, 4] as const
export const MAX_REPEAT = 26
/** Clients in one import. */
export const MAX_IMPORT = 2000
/** Change this when the text of the privacy page changes. */
export const PRIVACY_VERSION = '2026-12-21'
