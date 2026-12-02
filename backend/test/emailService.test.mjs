import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  EmailDeliveryError,
  GMAIL_API_TIMEOUTS,
  GMAIL_SEND_ENDPOINT,
  GMAIL_SEND_SCOPE,
  GOOGLE_TOKEN_ENDPOINT,
  OFFICIAL_EMAIL_SENDER,
  OFFICIAL_EMAIL_SENDER_VALUE,
  createGmailAccessTokenProvider,
  createGmailApiTransport,
  createMimeMessage,
  getSafeEmailFailureDetails,
  resolveEmailConfiguration,
  sendEmailChangeVerificationEmail,
  sendPasswordResetEmail,
} from '../dist/services/emailService.js'

const validEnvironment = (overrides = {}) => ({
  EMAIL_PROVIDER: 'gmail_api',
  EMAIL_FROM: OFFICIAL_EMAIL_SENDER_VALUE,
  GMAIL_CLIENT_ID: 'local-test-client-id',
  GMAIL_CLIENT_SECRET: 'local-test-client-secret',
  GMAIL_REFRESH_TOKEN: 'local-test-refresh-token',
  NODE_ENV: 'test',
  ...overrides,
})
const configuration = () => resolveEmailConfiguration(validEnvironment())
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('WP-12-06 Gmail API email transport', () => {
  it('requires explicit Gmail API mode, exact sender and credentials without SMTP fallback', () => {
    assert.deepEqual(configuration(), {
      clientId: 'local-test-client-id',
      clientSecret: 'local-test-client-secret',
      refreshToken: 'local-test-refresh-token',
    })
    for (const key of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN']) {
      assert.throws(
        () => resolveEmailConfiguration(validEnvironment({ [key]: '' })),
        (error) =>
          error instanceof EmailDeliveryError && error.category === 'configuration_missing',
      )
    }
    assert.throws(
      () => resolveEmailConfiguration(validEnvironment({ EMAIL_PROVIDER: 'smtp' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
    )
    assert.throws(
      () =>
        resolveEmailConfiguration(validEnvironment({ EMAIL_FROM: 'Spoof <other@example.com>' })),
      (error) => error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
    )
    assert.equal(GMAIL_SEND_SCOPE, 'https://www.googleapis.com/auth/gmail.send')
  })

  it('refreshes through the official endpoint with a form-encoded refresh_token grant', async () => {
    let request
    const accessToken = createGmailAccessTokenProvider(configuration(), {
      fetchImpl: async (url, options) => {
        request = { url, options }
        return jsonResponse({ access_token: 'mock-access-token', expires_in: 3600 })
      },
      now: () => 1_000,
    })
    assert.equal(await accessToken(), 'mock-access-token')
    assert.equal(request.url, GOOGLE_TOKEN_ENDPOINT)
    assert.equal(request.options.method, 'POST')
    assert.equal(request.options.headers['content-type'], 'application/x-www-form-urlencoded')
    assert.deepEqual(Object.fromEntries(request.options.body), {
      client_id: 'local-test-client-id',
      client_secret: 'local-test-client-secret',
      refresh_token: 'local-test-refresh-token',
      grant_type: 'refresh_token',
    })
    assert.ok(request.options.signal instanceof AbortSignal)
    assert.equal(GMAIL_API_TIMEOUTS.tokenRequest, 10_000)
  })

  it('caches valid access tokens, refreshes near expiry and coalesces concurrent refreshes', async () => {
    let now = 0
    let calls = 0
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    const accessToken = createGmailAccessTokenProvider(configuration(), {
      now: () => now,
      fetchImpl: async () => {
        calls += 1
        if (calls === 1) await gate
        return jsonResponse({ access_token: `token-${calls}`, expires_in: 120 })
      },
    })
    const first = accessToken()
    const concurrent = accessToken()
    release()
    assert.deepEqual(await Promise.all([first, concurrent]), ['token-1', 'token-1'])
    assert.equal(calls, 1)
    assert.equal(await accessToken(), 'token-1')
    now = 61_000
    assert.equal(await accessToken(), 'token-2')
    assert.equal(calls, 2)
  })

  it('classifies invalid clients, revoked refresh tokens and malformed token responses', async () => {
    const cases = [
      [{ error: 'invalid_client' }, 401, 'oauth_client_authentication'],
      [{ error: 'invalid_grant' }, 400, 'refresh_token_invalid'],
      [{ access_token: '', expires_in: 3600 }, 200, 'authorization'],
    ]
    for (const [body, status, category] of cases) {
      const accessToken = createGmailAccessTokenProvider(configuration(), {
        fetchImpl: async () => jsonResponse(body, status),
      })
      await assert.rejects(
        accessToken,
        (error) => error instanceof EmailDeliveryError && error.category === category,
      )
    }
  })

  it('constructs safe MIME with the official sender and Traditional Chinese encoding', async () => {
    const mime = await createMimeMessage({
      from: { name: 'Ignored', address: 'ignored@example.test' },
      to: 'member@example.test',
      subject: 'Movune 密碼重設',
      text: '請在 30 分鐘內完成密碼重設。',
    })
    const raw = mime.toString('utf8')
    assert.match(raw, /From: Movune <movune\.app@gmail\.com>/)
    assert.match(raw, /To: member@example\.test/)
    assert.match(raw, /Subject: =\?UTF-8\?[BQ]\?/i)
    assert.match(raw, /Content-Type: text\/plain; charset=utf-8/i)
    assert.match(raw, /Content-Transfer-Encoding: (quoted-printable|base64)/i)
  })

  it('rejects recipient and subject header injection before any provider request', async () => {
    for (const message of [
      { to: 'member@example.test\r\nBcc: attacker@example.test', subject: 'Safe', text: 'text' },
      { to: 'member@example.test', subject: 'Safe\r\nBcc: attacker@example.test', text: 'text' },
    ]) {
      await assert.rejects(
        () => createMimeMessage(message),
        (error) =>
          error instanceof EmailDeliveryError && error.category === 'configuration_invalid',
      )
    }
  })

  it('sends one Base64URL MIME message through users.me.messages.send with Bearer auth', async () => {
    const requests = []
    const transport = createGmailApiTransport(configuration(), {
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        if (url === GOOGLE_TOKEN_ENDPOINT) {
          return jsonResponse({ access_token: 'mock-access-token', expires_in: 3600 })
        }
        return jsonResponse({ id: 'mock-message-id' })
      },
    })
    const result = await sendPasswordResetEmail(
      'member@example.test',
      'https://jing913.github.io/movune/reset-password?token=local-token',
      transport,
    )
    assert.deepEqual(result, { messageId: 'mock-message-id' })
    assert.equal(requests.length, 2)
    const send = requests[1]
    assert.equal(send.url, GMAIL_SEND_ENDPOINT)
    assert.equal(send.options.headers.authorization, 'Bearer mock-access-token')
    assert.equal(send.options.headers['content-type'], 'application/json')
    const payload = JSON.parse(send.options.body)
    assert.match(payload.raw, /^[A-Za-z0-9_-]+$/)
    assert.doesNotMatch(payload.raw, /[+=/]/)
    const mime = Buffer.from(payload.raw, 'base64url').toString('utf8')
    assert.match(mime, /From: Movune <movune\.app@gmail\.com>/)
    assert.match(mime, /To: member@example\.test/)
    const unfoldedQuotedPrintable = mime.replace(/=\r?\n/g, '').replace(/=3D/g, '=')
    assert.match(
      unfoldedQuotedPrintable,
      /jing913\.github\.io\/movune\/reset-password\?token=local-token/,
    )
    assert.equal(GMAIL_API_TIMEOUTS.sendRequest, 15_000)
  })

  it('preserves both shared application email templates and the approved sender', async () => {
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

  it('classifies Gmail authorization, scope, quota, rejection and provider failures', async () => {
    const cases = [
      [401, {}, 'authorization'],
      [403, { error: { errors: [{ reason: 'insufficientPermissions' }] } }, 'insufficient_scope'],
      [429, { error: { errors: [{ reason: 'rateLimitExceeded' }] } }, 'quota'],
      [400, {}, 'message_rejected'],
      [503, {}, 'provider_unavailable'],
    ]
    for (const [status, body, category] of cases) {
      let calls = 0
      const transport = createGmailApiTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          return calls === 1
            ? jsonResponse({ access_token: 'mock-access-token', expires_in: 3600 })
            : jsonResponse(body, status)
        },
      })
      await assert.rejects(
        () =>
          sendPasswordResetEmail('member@example.test', 'https://example.test/reset', transport),
        (error) => error instanceof EmailDeliveryError && error.category === category,
      )
      assert.equal(calls, 2, 'send failures must not be retried')
    }
  })

  it('classifies timeout and network failures without retrying ambiguous sends', async () => {
    for (const [failure, category] of [
      [Object.assign(new Error('timed out'), { name: 'TimeoutError' }), 'timeout'],
      [new TypeError('network details may be sensitive'), 'connection'],
    ]) {
      let calls = 0
      const transport = createGmailApiTransport(configuration(), {
        fetchImpl: async () => {
          calls += 1
          if (calls === 1) return jsonResponse({ access_token: 'token', expires_in: 3600 })
          throw failure
        },
      })
      await assert.rejects(
        () =>
          sendPasswordResetEmail('member@example.test', 'https://example.test/reset', transport),
        (error) => error instanceof EmailDeliveryError && error.category === category,
      )
      assert.equal(calls, 2)
    }
  })

  it('exposes only allow-listed diagnostics and never serializes credentials or message data', () => {
    const secret = 'local-test-client-secret'
    const details = getSafeEmailFailureDetails(
      Object.assign(new Error(`secret=${secret}`), {
        code: 'EAUTH',
        command: 'AUTH',
        responseCode: 401,
        response: `recipient=member@example.test&token=${secret}`,
      }),
    )
    const serialized = JSON.stringify(details)
    assert.deepEqual(details, {
      category: 'authorization',
      providerCode: 'EAUTH',
      command: 'AUTH',
      responseCode: 401,
      timeoutType: null,
    })
    assert.doesNotMatch(serialized, new RegExp(secret))
    assert.doesNotMatch(serialized, /member@example\.test|recipient=|token=/)
  })
})
