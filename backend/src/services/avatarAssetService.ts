import { createHash } from 'node:crypto'

const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const allowedTypes = new Map([
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  ['image/webp', [0x52, 0x49, 0x46, 0x46]],
])

export class AvatarAssetError extends Error {}

export const validateAvatarAsset = (body: Buffer, contentType?: string) => {
  const signature = allowedTypes.get(contentType ?? '')
  if (!signature || body.length === 0 || body.length > MAX_AVATAR_BYTES) {
    throw new AvatarAssetError('頭像必須是 5 MB 以下的 JPEG、PNG 或 WebP 圖片')
  }
  if (!signature.every((byte, index) => body[index] === byte)) {
    throw new AvatarAssetError('圖片內容與檔案格式不符')
  }
}

export type AvatarAsset = { url: string; publicId: string }

type AvatarEnvironment = Partial<
  Record<
    | 'AVATAR_PROVIDER_MODE'
    | 'CLOUDINARY_CLOUD_NAME'
    | 'CLOUDINARY_API_KEY'
    | 'CLOUDINARY_API_SECRET',
    string
  >
>

const requiredCloudinaryValue = (environment: AvatarEnvironment, key: keyof AvatarEnvironment) => {
  const value = environment[key]?.trim()
  if (!value) throw new AvatarAssetError('頭像服務尚未啟用')
  return value
}

const signatureFor = (parameters: Record<string, string>, secret: string) =>
  createHash('sha1')
    .update(
      `${Object.entries(parameters)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}=${value}`)
        .join('&')}${secret}`,
    )
    .digest('hex')

const parseProviderResponse = async (response: Response) => {
  if (!response.ok) throw new AvatarAssetError('頭像服務暫時無法使用')
  const value: unknown = await response.json()
  if (
    typeof value !== 'object' ||
    value === null ||
    !('secure_url' in value) ||
    typeof value.secure_url !== 'string' ||
    !value.secure_url.startsWith('https://res.cloudinary.com/') ||
    !('public_id' in value) ||
    typeof value.public_id !== 'string'
  ) {
    throw new AvatarAssetError('頭像服務回應無效')
  }
  return { url: value.secure_url, publicId: value.public_id }
}

export const uploadAvatarAsset = async (
  userId: string,
  body: Buffer,
  contentType?: string,
  environment: AvatarEnvironment = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<AvatarAsset> => {
  validateAvatarAsset(body, contentType)
  const publicId = `movune/avatars/${userId}`
  if (environment.AVATAR_PROVIDER_MODE === 'mock') {
    const digest = createHash('sha256').update(body).digest('hex').slice(0, 16)
    return {
      publicId,
      url: `https://res.cloudinary.com/movune-mock/image/upload/${publicId}?v=${digest}`,
    }
  }
  if (environment.AVATAR_PROVIDER_MODE !== 'cloudinary') {
    throw new AvatarAssetError('頭像服務尚未啟用')
  }

  const cloudName = requiredCloudinaryValue(environment, 'CLOUDINARY_CLOUD_NAME')
  const apiKey = requiredCloudinaryValue(environment, 'CLOUDINARY_API_KEY')
  const secret = requiredCloudinaryValue(environment, 'CLOUDINARY_API_SECRET')
  const parameters = {
    overwrite: 'true',
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000).toString(),
    transformation: 'c_fill,g_auto,h_512,w_512',
  }
  const form = new FormData()
  for (const [key, value] of Object.entries(parameters)) form.set(key, value)
  form.set('api_key', apiKey)
  form.set('signature', signatureFor(parameters, secret))
  const bytes = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer
  form.set('file', new Blob([bytes], { type: contentType ?? 'application/octet-stream' }))
  const response = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) },
  )
  return parseProviderResponse(response)
}

export const deleteAvatarAsset = async (
  publicId: string,
  environment: AvatarEnvironment = process.env,
  fetchImpl: typeof fetch = fetch,
) => {
  if (environment.AVATAR_PROVIDER_MODE === 'mock') return
  if (environment.AVATAR_PROVIDER_MODE !== 'cloudinary') {
    throw new AvatarAssetError('頭像服務尚未啟用')
  }
  const cloudName = requiredCloudinaryValue(environment, 'CLOUDINARY_CLOUD_NAME')
  const apiKey = requiredCloudinaryValue(environment, 'CLOUDINARY_API_KEY')
  const secret = requiredCloudinaryValue(environment, 'CLOUDINARY_API_SECRET')
  const parameters = {
    invalidate: 'true',
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000).toString(),
  }
  const form = new FormData()
  for (const [key, value] of Object.entries(parameters)) form.set(key, value)
  form.set('api_key', apiKey)
  form.set('signature', signatureFor(parameters, secret))
  const response = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
    { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) },
  )
  if (!response.ok) throw new AvatarAssetError('頭像服務暫時無法使用')
}
