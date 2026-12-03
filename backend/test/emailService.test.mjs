import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  BREVO_API_TIMEOUTS,
  BREVO_SEND_ENDPOINT,
  EmailDeliveryError,
  OFFICIAL_EMAIL_REPLY_TO,
  OFFICIAL_EMAIL_SENDER,
  OFFICIAL_EMAIL_SENDER_VALUE,
  createBrevoTransport,
  getSafeEmailFailureDetails,
  resolveEmailConfiguration,
  sendEmailChangeVerificationEmail,
  sendPasswordResetEmail,
} from '../dist/services/emailService.js'

const validEnvironment = (overrides = {}) => ({
  EMAIL_PROVIDER: 'brevo',
  EMAIL_FROM: OFFICIAL_EMAIL_SENDER_VALUE,
  EMAIL_REPLY_TO: OFFICIAL_EMAIL_REPLY_TO,
  BREVO_API_KEY: 'local-test-api-key',
  NODE_ENV: 'test',
  ...overrides,
})
const configuration = () => resolveEmailConfiguration(validEnvironment())
const jsonResponse = (body, status = 201) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('WP-12-06 Brevo HTTPS email transport', () => {
  it('requires explicit Brevo mode, the approved sender, Reply-To and API key', () => {
    assert.deepEqual(configuration(), {
      apiKey: 'local-test-api-key',
      replyTo: 'movune.app@gmail.com',
    })
    for (const key of ['EMAIL_PROVIDER', 'EMAIL_FROM', 'EMAIL_REPLY_TO', 'BREVO_API_KEY']) {
      assert.throws(
        () => resolveEmailConfiguration(validEnvironment({ [key]: '' })),
        (error) =>
          error instanceof EmailDeliveryError && error.category === 'configuration_missing',
      )
    }
    for (const overrides of [
      { EMAIL_PROVIDER: 'gmail_api' },
      { EMAIL_FROM: 'Spoof <other@example.com>' },
      { EMAIL_REPLY_TO: 'other@example.com' },
    ]) {
      assert.throws(
        () => resolveEmailConfiguration(validEnvironment(overrides)),
        (error) =>
          error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
      )
    }
  })

  it('posts one official Brevo request with sender, Reply-To, recipient and API-key auth', async () => {
    const requests = []
    const transport = createBrevoTransport(configuration(), {
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return jsonResponse({ messageId: 'mock-message-id' })
      },
    })
    const result = await sendPasswordResetEmail(
      'member@example.test',
      'https://jing913.github.io/movune/reset-password?token=local-token',
      transport,
    )
    assert.deepEqual(result, { messageId: 'mock-message-id' })
    assert.equal(requests.length, 1)
    const request = requests[0]
    assert.equal(request.url, BREVO_SEND_ENDPOINT)
    assert.equal(request.options.method, 'POST')
    assert.equal(request.options.headers['api-key'], 'local-test-api-key')
    assert.equal(request.options.headers['content-type'], 'application/json')
    assert.ok(request.options.signal instanceof AbortSignal)
    const payload = JSON.parse(request.options.body)
    assert.deepEqual(payload.sender, { name: 'Movune', email: 'movune.app@gmail.com' })
    assert.deepEqual(payload.replyTo, { email: 'movune.app@gmail.com' })
    assert.deepEqual(payload.to, [
      { email: 'member@example.test', contactPixelTrackingConsent: false },
    ])
    assert.equal(payload.subject, 'Movune 密碼重設')
    assert.match(payload.textContent, /reset-password\?token=local-token/)
    assert.doesNotMatch(request.options.body, /brevosend\.com/)
    assert.equal(BREVO_API_TIMEOUTS.sendRequest, 15_000)
  })

  it('preserves both application email templates, links and the approved sender', async () => {
    const messages = []
    const transport = {
      async sendMail(message) {
        messages.push(message)
        return { messageId: 'mock-only' }
      },
    }
    await sendPasswordResetEmail(
      'member@example.test',
      'https://example.test/reset-password?token=reset-token',
      transport,
    )
    await sendEmailChangeVerificationEmail(
      'new@example.test',
      'https://example.test/verify-email?token=verify-token',
      transport,
    )
    assert.deepEqual(
      messages.map((message) => message.from),
      [OFFICIAL_EMAIL_SENDER, OFFICIAL_EMAIL_SENDER],
    )
    assert.match(messages[0].text, /reset-password\?token=reset-token/)
    assert.match(messages[1].text, /verify-email\?token=verify-token/)
    assert.deepEqual(
      messages.map((message) => message.subject),
      ['Movune 密碼重設', 'Movune 電子郵件變更驗證'],
    )
  })

  it('rejects recipient and subject header injection before a provider request', async () => {
    for (const message of [
      { to: 'member@example.test\r\nBcc: attacker@example.test', subject: 'Safe', text: 'text' },
      { to: 'member@example.test', subject: 'Safe\r\nBcc: attacker@example.test', text: 'text' },
    ]) {
      let calls = 0
      const transport = createBrevoTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          return jsonResponse({ messageId: 'must-not-send' })
        },
      })
      await assert.rejects(
        () => transport.sendMail(message),
        (error) =>
          error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
      )
      assert.equal(calls, 0)
    }
  })

  it('classifies authentication, quota, rejection and provider failures without retrying', async () => {
    const cases = [
      [401, { code: 'unauthorized' }, 'authorization'],
      [403, { code: 'permission_denied' }, 'authorization'],
      [429, { code: 'too_many_requests' }, 'quota'],
      [400, { code: 'invalid_parameter' }, 'message_rejected'],
      [503, { code: 'service_unavailable' }, 'provider_unavailable'],
    ]
    for (const [status, body, category] of cases) {
      let calls = 0
      const transport = createBrevoTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          return jsonResponse(body, status)
        },
      })
      await assert.rejects(
        () =>
          sendPasswordResetEmail('member@example.test', 'https://example.test/reset', transport),
        (error) => error instanceof EmailDeliveryError && error.category === category,
      )
      assert.equal(calls, 1, 'provider failures must not be retried')
    }
  })

  it('rejects malformed success responses without retrying', async () => {
    for (const body of [{}, { messageId: '' }, { messageId: 123 }]) {
      let calls = 0
      const transport = createBrevoTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          return jsonResponse(body)
        },
      })
      await assert.rejects(
        () =>
          sendPasswordResetEmail('member@example.test', 'https://example.test/reset', transport),
        (error) =>
          error instanceof EmailDeliveryError &&
          error.category === 'unexpected' &&
          error.providerCode === 'invalid_provider_response',
      )
      assert.equal(calls, 1)
    }
  })

  it('classifies timeout and network failures without retrying ambiguous sends', async () => {
    for (const [failure, category] of [
      [Object.assign(new Error('timed out'), { name: 'TimeoutError' }), 'timeout'],
      [new TypeError('network details may be sensitive'), 'connection'],
    ]) {
      let calls = 0
      const transport = createBrevoTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          throw failure
        },
      })
      await assert.rejects(
        () =>
          sendPasswordResetEmail('member@example.test', 'https://example.test/reset', transport),
        (error) => error instanceof EmailDeliveryError && error.category === category,
      )
      assert.equal(calls, 1)
    }
  })

  it('exposes only allow-listed diagnostics and never serializes keys, recipients or message data', () => {
    const secret = 'local-test-api-key'
    const details = getSafeEmailFailureDetails(
      Object.assign(new Error(`secret=${secret}`), {
        code: 'EAUTH',
        command: 'POST',
        responseCode: 401,
        response: `recipient=member@example.test&token=${secret}`,
      }),
    )
    const serialized = JSON.stringify(details)
    assert.deepEqual(details, {
      category: 'authorization',
      providerCode: 'EAUTH',
      command: 'POST',
      responseCode: 401,
      timeoutType: null,
    })
    assert.doesNotMatch(serialized, new RegExp(secret))
    assert.doesNotMatch(serialized, /member@example\.test|recipient=|token=/)
  })
})
