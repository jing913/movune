import nodemailer, { type SendMailOptions } from 'nodemailer'

export const OFFICIAL_EMAIL_SENDER = { name: 'Movune', address: 'movune.app@gmail.com' } as const
export const OFFICIAL_EMAIL_SENDER_VALUE = 'Movune <movune.app@gmail.com>'
export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
export const GMAIL_SEND_ENDPOINT = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
export const GMAIL_API_TIMEOUTS = {
  tokenRequest: 10_000,
  sendRequest: 15_000,
  accessTokenRefreshMargin: 60_000,
} as const

type EmailEnvironmentKey =
  | 'EMAIL_PROVIDER'
  | 'EMAIL_FROM'
  | 'GMAIL_CLIENT_ID'
  | 'GMAIL_CLIENT_SECRET'
  | 'GMAIL_REFRESH_TOKEN'
type EmailEnvironment = Partial<Record<EmailEnvironmentKey | 'NODE_ENV', string>>

export type EmailFailureCategory =
  | 'configuration_missing'
  | 'configuration_invalid'
  | 'oauth_client_authentication'
  | 'refresh_token_invalid'
  | 'authorization'
  | 'insufficient_scope'
  | 'quota'
  | 'connection'
  | 'timeout'
  | 'provider_unavailable'
  | 'message_rejected'
  | 'unexpected'

type ProviderFailure = {
  code?: unknown
  command?: unknown
  responseCode?: unknown
  timeoutType?: unknown
}
export type SafeEmailFailureDetails = {
  category: EmailFailureCategory
  providerCode: string | null
  command: string | null
  responseCode: number | null
  timeoutType: string | null
}

export class EmailDeliveryError extends Error {
  readonly category: EmailFailureCategory
  readonly providerCode: string | null
  readonly command: string | null
  readonly responseCode: number | null
  readonly timeoutType: string | null

  constructor(
    category: EmailFailureCategory,
    details: Omit<SafeEmailFailureDetails, 'category'> = {
      providerCode: null,
      command: null,
      responseCode: null,
      timeoutType: null,
    },
    cause?: unknown,
  ) {
    super(`Email delivery failed (${category})`, cause === undefined ? undefined : { cause })
    this.name = 'EmailDeliveryError'
    this.category = category
    this.providerCode = details.providerCode
    this.command = details.command
    this.responseCode = details.responseCode
    this.timeoutType = details.timeoutType
  }
}

const configurationError = (category: 'configuration_missing' | 'configuration_invalid') =>
  new EmailDeliveryError(category)
const requiredValue = (environment: EmailEnvironment, key: EmailEnvironmentKey) => {
  const value = environment[key]?.trim()
  if (!value) throw configurationError('configuration_missing')
  return value
}

export interface GmailApiConfiguration {
  clientId: string
  clientSecret: string
  refreshToken: string
}

export const resolveEmailConfiguration = (
  environment: EmailEnvironment = process.env,
): GmailApiConfiguration => {
  const provider = requiredValue(environment, 'EMAIL_PROVIDER')
  const from = requiredValue(environment, 'EMAIL_FROM')
  const clientId = requiredValue(environment, 'GMAIL_CLIENT_ID')
  const clientSecret = requiredValue(environment, 'GMAIL_CLIENT_SECRET')
  const refreshToken = requiredValue(environment, 'GMAIL_REFRESH_TOKEN')
  if (provider !== 'gmail_api' || from !== OFFICIAL_EMAIL_SENDER_VALUE) {
    throw configurationError('configuration_invalid')
  }
  return { clientId, clientSecret, refreshToken }
}

export const validateEmailConfiguration = (environment: EmailEnvironment = process.env) => {
  try {
    resolveEmailConfiguration(environment)
  } catch (error) {
    if (
      error instanceof EmailDeliveryError &&
      error.category === 'configuration_missing' &&
      environment.NODE_ENV !== 'production'
    ) {
      console.warn('[DEV ONLY] Gmail API configuration is incomplete; system email is disabled.')
      return
    }
    throw error
  }
}

const safeString = (value: unknown) =>
  typeof value === 'string' && /^[A-Z0-9 ._/-]{1,64}$/i.test(value) ? value : null
const safeResponseCode = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599
    ? value
    : null

export const classifyEmailFailure = (error: unknown): SafeEmailFailureDetails => {
  if (error instanceof EmailDeliveryError) {
    return {
      category: error.category,
      providerCode: error.providerCode,
      command: error.command,
      responseCode: error.responseCode,
      timeoutType: error.timeoutType,
    }
  }
  const failure = typeof error === 'object' && error !== null ? (error as ProviderFailure) : {}
  const providerCode = safeString(failure.code)
  const command = safeString(failure.command)
  const responseCode = safeResponseCode(failure.responseCode)
  const timeoutType = safeString(failure.timeoutType)
  let category: EmailFailureCategory = 'unexpected'
  if (providerCode === 'ETIMEDOUT' || providerCode === 'ABORT_ERR') category = 'timeout'
  else if (['ECONNECTION', 'EDNS', 'ESOCKET', 'ETLS'].includes(providerCode ?? '')) {
    category = 'connection'
  } else if (providerCode === 'EAUTH' || providerCode === 'ENOAUTH') category = 'authorization'
  else if (providerCode === 'EMESSAGE' || responseCode !== null) category = 'message_rejected'
  return { category, providerCode, command, responseCode, timeoutType }
}
export const getSafeEmailFailureDetails = (error: unknown) => classifyEmailFailure(error)

type JsonRecord = Record<string, unknown>
const readJsonRecord = async (response: Response): Promise<JsonRecord> => {
  try {
    const value: unknown = await response.json()
    return typeof value === 'object' && value !== null ? (value as JsonRecord) : {}
  } catch {
    return {}
  }
}
const providerError = (
  category: EmailFailureCategory,
  responseCode: number | null,
  providerCode: string | null = null,
) =>
  new EmailDeliveryError(category, {
    providerCode: safeString(providerCode),
    command: null,
    responseCode,
    timeoutType: null,
  })
const classifyFetchFailure = (error: unknown) => {
  if (error instanceof EmailDeliveryError) return error
  if (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error.name === 'TimeoutError' || error.name === 'AbortError')
  ) {
    return providerError('timeout', null, 'request_timeout')
  }
  return providerError('connection', null, 'network_failure')
}

type GmailApiDependencies = { fetchImpl?: typeof fetch; now?: () => number }
type AccessToken = { value: string; expiresAt: number }
const resolveTokenFailure = async (response: Response) => {
  const body = await readJsonRecord(response)
  const code = safeString(body.error)
  if (code === 'invalid_client' || response.status === 401) {
    return providerError('oauth_client_authentication', response.status, code)
  }
  if (code === 'invalid_grant') return providerError('refresh_token_invalid', response.status, code)
  return providerError('authorization', response.status, code)
}

export const createGmailAccessTokenProvider = (
  configuration: GmailApiConfiguration,
  dependencies: GmailApiDependencies = {},
) => {
  const fetchImpl = dependencies.fetchImpl ?? fetch
  const now = dependencies.now ?? Date.now
  let cached: AccessToken | null = null
  let refreshInFlight: Promise<string> | null = null
  const refresh = async () => {
    let response: Response
    try {
      response = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: configuration.clientId,
          client_secret: configuration.clientSecret,
          refresh_token: configuration.refreshToken,
          grant_type: 'refresh_token',
        }),
        signal: AbortSignal.timeout(GMAIL_API_TIMEOUTS.tokenRequest),
      })
    } catch (error) {
      throw classifyFetchFailure(error)
    }
    if (!response.ok) throw await resolveTokenFailure(response)
    const body = await readJsonRecord(response)
    const value = typeof body.access_token === 'string' ? body.access_token : ''
    const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : Number.NaN
    if (!value || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw providerError('authorization', response.status, 'invalid_token_response')
    }
    cached = { value, expiresAt: now() + expiresIn * 1000 }
    return value
  }
  return async () => {
    if (cached && cached.expiresAt - now() > GMAIL_API_TIMEOUTS.accessTokenRefreshMargin) {
      return cached.value
    }
    if (!refreshInFlight) {
      refreshInFlight = refresh().finally(() => {
        refreshInFlight = null
      })
    }
    return refreshInFlight
  }
}

const mimeTransport = nodemailer.createTransport({
  streamTransport: true,
  buffer: true,
  newline: 'unix',
})
const containsHeaderBreak = (value: string) => /[\r\n]/.test(value)
const validRecipient = (value: string) =>
  !containsHeaderBreak(value) && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)

export const createMimeMessage = async (message: SendMailOptions) => {
  const recipient = typeof message.to === 'string' ? message.to : ''
  const subject = typeof message.subject === 'string' ? message.subject : ''
  if (!validRecipient(recipient) || !subject || containsHeaderBreak(subject)) {
    throw providerError('configuration_invalid', null, 'invalid_message_headers')
  }
  const result = await mimeTransport.sendMail({
    ...message,
    from: OFFICIAL_EMAIL_SENDER,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  if (!Buffer.isBuffer(result.message)) {
    throw providerError('unexpected', null, 'mime_generation_failed')
  }
  return result.message
}

const gmailFailureReason = (body: JsonRecord) => {
  const error =
    typeof body.error === 'object' && body.error !== null ? (body.error as JsonRecord) : {}
  const errors = Array.isArray(error.errors) ? error.errors : []
  const first = errors[0]
  return typeof first === 'object' && first !== null && 'reason' in first
    ? safeString((first as JsonRecord).reason)
    : null
}
const resolveGmailFailure = async (response: Response) => {
  const body = await readJsonRecord(response)
  const reason = gmailFailureReason(body)
  if (response.status === 401) return providerError('authorization', response.status, reason)
  if (
    response.status === 429 ||
    reason === 'rateLimitExceeded' ||
    reason === 'userRateLimitExceeded'
  ) {
    return providerError('quota', response.status, reason)
  }
  if (reason === 'insufficientPermissions' || reason === 'forbidden') {
    return providerError('insufficient_scope', response.status, reason)
  }
  if (response.status >= 500) return providerError('provider_unavailable', response.status, reason)
  return providerError('message_rejected', response.status, reason)
}

export type EmailTransport = { sendMail(message: SendMailOptions): Promise<unknown> }
export const createGmailApiTransport = (
  configuration: GmailApiConfiguration = resolveEmailConfiguration(),
  dependencies: GmailApiDependencies = {},
): EmailTransport => {
  const fetchImpl = dependencies.fetchImpl ?? fetch
  const accessToken = createGmailAccessTokenProvider(configuration, dependencies)
  return {
    async sendMail(message) {
      const mime = await createMimeMessage(message)
      const token = await accessToken()
      let response: Response
      try {
        response = await fetchImpl(GMAIL_SEND_ENDPOINT, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ raw: mime.toString('base64url') }),
          signal: AbortSignal.timeout(GMAIL_API_TIMEOUTS.sendRequest),
        })
      } catch (error) {
        // Ambiguous send failures are deliberately not retried to avoid duplicate messages.
        throw classifyFetchFailure(error)
      }
      if (!response.ok) throw await resolveGmailFailure(response)
      const body = await readJsonRecord(response)
      return { messageId: typeof body.id === 'string' ? body.id : null }
    },
  }
}
export const createEmailTransport = () => createGmailApiTransport()

export const sendEmail = async (
  message: Omit<SendMailOptions, 'from'>,
  transport: EmailTransport = createEmailTransport(),
) => {
  try {
    return await transport.sendMail({ ...message, from: OFFICIAL_EMAIL_SENDER })
  } catch (error) {
    const details = classifyEmailFailure(error)
    throw new EmailDeliveryError(details.category, details, error)
  }
}

export const sendPasswordResetEmail = async (
  recipient: string,
  resetUrl: string,
  transport?: EmailTransport,
) =>
  sendEmail(
    {
      to: recipient,
      subject: 'Movune 密碼重設',
      text: [
        '我們收到你的 Movune 密碼重設請求。',
        '',
        '請在 30 分鐘內使用以下連結設定新密碼：',
        resetUrl,
        '',
        '如果你沒有提出此要求，可以忽略這封信。',
      ].join('\n'),
    },
    transport,
  )

export const sendEmailChangeVerificationEmail = async (
  recipient: string,
  verificationUrl: string,
  transport?: EmailTransport,
) =>
  sendEmail(
    {
      to: recipient,
      subject: 'Movune 電子郵件變更驗證',
      text: [
        '我們收到你的 Movune 電子郵件變更請求。',
        '',
        '請在 30 分鐘內使用以下連結完成驗證：',
        verificationUrl,
        '',
        '如果你沒有提出此要求，請不要使用此連結。',
      ].join('\n'),
    },
    transport,
  )
