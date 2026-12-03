export const OFFICIAL_EMAIL_SENDER = { name: 'Movune', address: 'movune.app@gmail.com' } as const
export const OFFICIAL_EMAIL_SENDER_VALUE = 'Movune <movune.app@gmail.com>'
export const OFFICIAL_EMAIL_REPLY_TO = 'movune.app@gmail.com'
export const BREVO_SEND_ENDPOINT = 'https://api.brevo.com/v3/smtp/email'
export const BREVO_API_TIMEOUTS = { sendRequest: 15_000 } as const

type EmailEnvironmentKey = 'EMAIL_PROVIDER' | 'EMAIL_FROM' | 'EMAIL_REPLY_TO' | 'BREVO_API_KEY'
type EmailEnvironment = Partial<Record<EmailEnvironmentKey | 'NODE_ENV', string>>

export type EmailFailureCategory =
  | 'configuration_missing'
  | 'configuration_invalid'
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

export interface BrevoConfiguration {
  apiKey: string
  replyTo: string
}

export const resolveEmailConfiguration = (
  environment: EmailEnvironment = process.env,
): BrevoConfiguration => {
  const provider = requiredValue(environment, 'EMAIL_PROVIDER')
  const from = requiredValue(environment, 'EMAIL_FROM')
  const replyTo = requiredValue(environment, 'EMAIL_REPLY_TO')
  const apiKey = requiredValue(environment, 'BREVO_API_KEY')
  if (
    provider !== 'brevo' ||
    from !== OFFICIAL_EMAIL_SENDER_VALUE ||
    replyTo !== OFFICIAL_EMAIL_REPLY_TO
  ) {
    throw configurationError('configuration_invalid')
  }
  return { apiKey, replyTo }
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
      console.warn('[DEV ONLY] Brevo email configuration is incomplete; system email is disabled.')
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

const containsHeaderBreak = (value: string) => /[\r\n]/.test(value)
const validRecipient = (value: string) =>
  !containsHeaderBreak(value) && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)

export type EmailMessage = {
  from?: typeof OFFICIAL_EMAIL_SENDER
  to: string
  subject: string
  text: string
  html?: string
}

const validateMessage = (message: EmailMessage) => {
  if (
    !validRecipient(message.to) ||
    !message.subject ||
    containsHeaderBreak(message.subject) ||
    !message.text
  ) {
    throw providerError('configuration_invalid', null, 'invalid_message')
  }
}

const brevoFailureCode = (body: JsonRecord) => safeString(body.code)
const resolveBrevoFailure = async (response: Response) => {
  const body = await readJsonRecord(response)
  const code = brevoFailureCode(body)
  if (response.status === 401 || response.status === 403) {
    return providerError('authorization', response.status, code)
  }
  if (response.status === 429) return providerError('quota', response.status, code)
  if (response.status >= 500) return providerError('provider_unavailable', response.status, code)
  return providerError('message_rejected', response.status, code)
}

type BrevoDependencies = { fetchImpl?: typeof fetch }
export type EmailTransport = { sendMail(message: EmailMessage): Promise<unknown> }

export const createBrevoTransport = (
  configuration: BrevoConfiguration = resolveEmailConfiguration(),
  dependencies: BrevoDependencies = {},
): EmailTransport => {
  const fetchImpl = dependencies.fetchImpl ?? fetch
  return {
    async sendMail(message) {
      validateMessage(message)
      let response: Response
      try {
        response = await fetchImpl(BREVO_SEND_ENDPOINT, {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'api-key': configuration.apiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: OFFICIAL_EMAIL_SENDER.name, email: OFFICIAL_EMAIL_SENDER.address },
            replyTo: { email: configuration.replyTo },
            to: [{ email: message.to, contactPixelTrackingConsent: false }],
            subject: message.subject,
            textContent: message.text,
            ...(message.html === undefined ? {} : { htmlContent: message.html }),
          }),
          signal: AbortSignal.timeout(BREVO_API_TIMEOUTS.sendRequest),
        })
      } catch (error) {
        // Ambiguous send failures are deliberately not retried to avoid duplicate messages.
        throw classifyFetchFailure(error)
      }
      if (response.status !== 201) throw await resolveBrevoFailure(response)
      const body = await readJsonRecord(response)
      const messageId = typeof body.messageId === 'string' ? body.messageId.trim() : ''
      if (!messageId) {
        throw providerError('unexpected', response.status, 'invalid_provider_response')
      }
      return { messageId }
    },
  }
}
export const createEmailTransport = () => createBrevoTransport()

export const sendEmail = async (
  message: Omit<EmailMessage, 'from'>,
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
