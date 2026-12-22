import 'server-only'
import sharp from 'sharp'
import { rows } from './db'
import { ApiError, readBytes } from './http'
import type { Picture } from './types'

export const MAX_GALLERY = 24
const MAX_BYTES = 25 * 1024 * 1024

export const listImages = (businessId: string) =>
  rows<Picture>('select id, kind, width, height from images where business_id = $1 order by position, created_at', [businessId])

/** Resizes, turns the photo the right way up and drops its metadata, which may include where it was taken. */
export async function preparePicture(request: Request, kind: Picture['kind']) {
  const input = await readBytes(request, MAX_BYTES, 'image_too_big')
  const size = kind === 'logo' ? 512 : 2000
  try {
    const { data, info } = await sharp(input, { limitInputPixels: 120_000_000 })
      .rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  } catch {
    throw new ApiError(400, 'image_invalid')
  }
}
