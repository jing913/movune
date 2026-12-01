import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  EmailDeliveryError,
  OFFICIAL_EMAIL_SENDER,
  OFFICIAL_EMAIL_SENDER_VALUE,
  SMTP_TIMEOUTS,
  classifyEmailFailure,
  createSmtpTransportOptions,
  getSafeEmailFailureDetails,
  resolveEmailConfiguration,
  sendPasswordResetEmail,
} from '../dist/services/emailService.js'

const validEnvironment = (overrides = {}) => ({
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'movune.app@gmail.com',
  SMTP_PASS: 'test-only-app-password',
  SMTP_FROM: OFFICIAL_EMAIL_SENDER_VALUE,
  NODE_ENV: 'test',
  ...overrides,
})

describe('WP-12-02 email transport', () => {
  it('resolves valid Gmail SMTP configuration and applies bounded transport waits', () => {
    const configuration = resolveEmailConfiguration(validEnvironment())
    assert.deepEqual(configuration, {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: 'movune.app@gmail.com',
      pass: 'test-only-app-password',
    })

    const options = createSmtpTransportOptions(configuration)
    assert.deepEqual(
      {
        connectionTimeout: options.connectionTimeout,
        greetingTimeout: options.greetingTimeout,
        socketTimeout: options.socketTimeout,
        dnsTimeout: options.dnsTimeout,
      },
      SMTP_TIMEOUTS,
    )
    assert.equal(options.disableFileAccess, true)
    assert.equal(options.disableUrlAccess, true)
  })

  it('distinguishes missing and invalid SMTP configuration without exposing values', () => {
    assert.throws(
      () => resolveEmailConfiguration(validEnvironment({ SMTP_PASS: '' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_missing',
    )
    assert.throws(
      () => resolveEmailConfiguration(validEnvironment({ SMTP_PORT: 'invalid' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
    )
    assert.throws(
      () => resolveEmailConfiguration(validEnvironment({ SMTP_FROM: 'Spoof <other@example.com>' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
    )
    assert.throws(
      () => resolveEmailConfiguration(validEnvironment({ SMTP_USER: 'other@gmail.com' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
    )
  })

  it('creates a mocked reset email with the official sender, recipient, subject and route', async () => {
    let message
    const transport = {
      async sendMail(candidate) {
        message = candidate
        return { messageId: 'mock-only' }
      },
    }
    const resetUrl = 'https://jing913.github.io/movune/reset-password?token=local-test-token'

    await sendPasswordResetEmail('member@example.test', resetUrl, transport)

    assert.deepEqual(message.from, OFFICIAL_EMAIL_SENDER)
    assert.equal(message.to, 'member@example.test')
    assert.equal(message.subject, 'Movune 密碼重設')
    assert.match(message.text, /30 分鐘/)
    assert.match(message.text, /https:\/\/jing913\.github\.io\/movune\/reset-password\?token=/)
  })

  it('classifies supported Nodemailer authentication, timeout, connection and rejection errors', () => {
    assert.equal(
      classifyEmailFailure({ code: 'EAUTH', command: 'AUTH PLAIN' }).category,
      'authentication',
    )
    assert.equal(
      classifyEmailFailure({ code: 'ETIMEDOUT', timeoutType: 'CONNECT_TIMEOUT' }).category,
      'timeout',
    )
    assert.equal(classifyEmailFailure({ code: 'EDNS', command: 'CONN' }).category, 'connection')
    assert.equal(
      classifyEmailFailure({ code: 'EENVELOPE', command: 'MAIL FROM', responseCode: 550 }).category,
      'sender_rejected',
    )
    assert.equal(
      classifyEmailFailure({ code: 'EMESSAGE', command: 'DATA', responseCode: 554 }).category,
      'message_rejected',
    )
  })

  it('wraps mocked transport failures in the sanitized delivery error contract', async () => {
    await assert.rejects(
      () =>
        sendPasswordResetEmail('member@example.test', 'https://example.test/reset', {
          async sendMail() {
            throw Object.assign(new Error('provider response may contain sensitive text'), {
              code: 'ETIMEDOUT',
              timeoutType: 'SOCKET_TIMEOUT',
            })
          },
        }),
      (error) =>
        error instanceof EmailDeliveryError &&
        error.category === 'timeout' &&
        error.timeoutType === 'SOCKET_TIMEOUT' &&
        !error.message.includes('provider response'),
    )
  })

  it('returns only allow-listed diagnostics and omits secrets, URLs and provider response text', () => {
    const secret = 'test-only-secret-app-password'
    const details = getSafeEmailFailureDetails({
      code: 'EAUTH',
      command: 'AUTH PLAIN',
      responseCode: 535,
      message: `password=${secret}`,
      response: `reset=https://example.test/reset?token=${secret}`,
      recipient: 'member@example.test',
    })
    const serialized = JSON.stringify(details)

    assert.deepEqual(details, {
      category: 'authentication',
      providerCode: 'EAUTH',
      command: 'AUTH PLAIN',
      responseCode: 535,
      timeoutType: null,
    })
    assert.doesNotMatch(serialized, new RegExp(secret))
    assert.doesNotMatch(serialized, /member@example\.test|reset\?|password=/)
  })
})
