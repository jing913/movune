import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer'

export const OFFICIAL_EMAIL_SENDER = {
  name: 'Movune',
  address: 'movune.app@gmail.com',
} as const

export const OFFICIAL_EMAIL_SENDER_VALUE = 'Movune <movune.app@gmail.com>'

export const SMTP_TIMEOUTS = {
  connectionTimeout: 15_000,
  greetingTimeout: 10_000,
  socketTimeout: 30_000,
  dnsTimeout: 10_000,
} as const

type SmtpEnvironmentKey =
  'SMTP_HOST' | 'SMTP_PORT' | 'SMTP_SECURE' | 'SMTP_USER' | 'SMTP_PASS' | 'SMTP_FROM'

type EmailEnvironment = Partial<Record<SmtpEnvironmentKey | 'NODE_ENV', string>>

export type EmailFailureCategory =
  | 'configuration_missing'
  | 'configuration_invalid'
  | 'authentication'
  | 'connection'
  | 'timeout'
  | 'sender_rejected'
  | 'message_rejected'
  | 'unexpected'

export interface SmtpConfiguration {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
}

type NodemailerFailure = {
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

const requiredValue = (environment: EmailEnvironment, key: SmtpEnvironmentKey) => {
  const value = environment[key]?.trim()
  if (!value) throw configurationError('configuration_missing')
  return value
}

export const resolveEmailConfiguration = (
  environment: EmailEnvironment = process.env,
): SmtpConfiguration => {
  const host = requiredValue(environment, 'SMTP_HOST')
  const port = Number(requiredValue(environment, 'SMTP_PORT'))
  const secureValue = requiredValue(environment, 'SMTP_SECURE')
  const user = requiredValue(environment, 'SMTP_USER')
  const pass = requiredValue(environment, 'SMTP_PASS')
  const from = requiredValue(environment, 'SMTP_FROM')

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw configurationError('configuration_invalid')
  }
  if (secureValue !== 'true' && secureValue !== 'false') {
    throw configurationError('configuration_invalid')
  }
  if (from !== OFFICIAL_EMAIL_SENDER_VALUE) {
    throw configurationError('configuration_invalid')
  }
  if (
    host.toLowerCase() === 'smtp.gmail.com' &&
    user.toLowerCase() !== OFFICIAL_EMAIL_SENDER.address
  ) {
    throw configurationError('configuration_invalid')
  }

  return {
    host,
    port,
    secure: secureValue === 'true',
    user,
    pass,
  }
}

export const createSmtpTransportOptions = (smtp: SmtpConfiguration) => ({
  host: smtp.host,
  port: smtp.port,
  secure: smtp.secure,
  auth: {
    user: smtp.user,
    pass: smtp.pass,
  },
  ...SMTP_TIMEOUTS,
  disableFileAccess: true,
  disableUrlAccess: true,
})

export const createEmailTransport = (smtp: SmtpConfiguration = resolveEmailConfiguration()) =>
  nodemailer.createTransport(createSmtpTransportOptions(smtp))

export const validateEmailConfiguration = (environment: EmailEnvironment = process.env) => {
  try {
    resolveEmailConfiguration(environment)
  } catch (error) {
    if (
      error instanceof EmailDeliveryError &&
      error.category === 'configuration_missing' &&
      environment.NODE_ENV !== 'production'
    ) {
      console.warn('[DEV ONLY] SMTP configuration is incomplete; password reset email is disabled.')
      return
    }
    throw error
  }
}

const safeString = (value: unknown) =>
  typeof value === 'string' && /^[A-Z0-9 _-]{1,64}$/i.test(value) ? value : null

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

  const failure = typeof error === 'object' && error !== null ? (error as NodemailerFailure) : {}
  const providerCode = safeString(failure.code)
  const command = safeString(failure.command)
  const responseCode = safeResponseCode(failure.responseCode)
  const timeoutType = safeString(failure.timeoutType)

  let category: EmailFailureCategory = 'unexpected'
  if (providerCode === 'EAUTH' || providerCode === 'ENOAUTH' || providerCode === 'EOAUTH2') {
    category = 'authentication'
  } else if (providerCode === 'ETIMEDOUT') {
    category = 'timeout'
  } else if (['ECONNECTION', 'EDNS', 'ESOCKET', 'ETLS', 'EPROXY'].includes(providerCode ?? '')) {
    category = 'connection'
  } else if (providerCode === 'ECONFIG') {
    category = 'configuration_invalid'
  } else if (providerCode === 'EENVELOPE' && command?.toUpperCase().startsWith('MAIL')) {
    category = 'sender_rejected'
  } else if (providerCode === 'EENVELOPE' || providerCode === 'EMESSAGE' || responseCode !== null) {
    category = 'message_rejected'
  }

  return { category, providerCode, command, responseCode, timeoutType }
}

export const getSafeEmailFailureDetails = (error: unknown) => classifyEmailFailure(error)

export const sendEmail = async (
  message: Omit<SendMailOptions, 'from'>,
  transport: Pick<Transporter, 'sendMail'> = createEmailTransport(),
) => {
  try {
    return await transport.sendMail({
      ...message,
      from: OFFICIAL_EMAIL_SENDER,
    })
  } catch (error) {
    const details = classifyEmailFailure(error)
    throw new EmailDeliveryError(details.category, details, error)
  }
}

export const sendPasswordResetEmail = async (
  recipient: string,
  resetUrl: string,
  transport?: Pick<Transporter, 'sendMail'>,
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
  transport?: Pick<Transporter, 'sendMail'>,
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
