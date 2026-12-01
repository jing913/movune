import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import {
  FORGOT_PASSWORD_MESSAGE,
  INVALID_RESET_TOKEN_MESSAGE,
  PASSWORD_RESET_TOKEN_TTL_MS,
  createForgotPasswordHandler,
  issuePasswordReset,
  resetPassword,
} from '../dist/controllers/authController.js'
import { EmailDeliveryError } from '../dist/services/emailService.js'
import { PasswordResetToken } from '../dist/models/passwordResetTokenModel.js'
import { RefreshToken } from '../dist/models/refreshTokenModel.js'
import { User } from '../dist/models/userModel.js'
import { FORGOT_PASSWORD_RATE_LIMIT } from '../dist/routes/auth.js'

const originalFindOneAndDelete = PasswordResetToken.findOneAndDelete
const originalFindById = User.findById
const originalDeleteMany = RefreshToken.deleteMany

afterEach(() => {
  PasswordResetToken.findOneAndDelete = originalFindOneAndDelete
  User.findById = originalFindById
  RefreshToken.deleteMany = originalDeleteMany
})

const createResponse = () => {
  const result = { statusCode: null, body: null }
  return {
    result,
    response: {
      status(code) {
        result.statusCode = code
        return this
      },
      json(body) {
        result.body = body
        return this
      },
    },
  }
}

describe('WP-12-02 password recovery safety', () => {
  it('keeps the approved 15-minute, five-request forgot-password limit', () => {
    assert.deepEqual(FORGOT_PASSWORD_RATE_LIMIT, {
      windowMs: 15 * 60 * 1000,
      limit: 5,
    })
  })

  it('issues one hashed reset token for 30 minutes and builds the GitHub Pages route', async () => {
    const now = Date.UTC(2026, 11, 1, 12, 0, 0)
    const observed = {}

    await issuePasswordReset('member@example.test', {
      findUserByEmail: async () => ({ id: 'user-1', email: 'member@example.test' }),
      upsertResetToken: async (userId, tokenHash, expiresAt) => {
        Object.assign(observed, { userId, tokenHash, expiresAt })
      },
      createToken: () => 'raw-local-token',
      hashToken: () => 'hashed-local-token',
      createResetUrl: (token) =>
        `https://jing913.github.io/movune/reset-password?token=${encodeURIComponent(token)}`,
      sendResetEmail: async (recipient, resetUrl) => {
        Object.assign(observed, { recipient, resetUrl })
      },
      now: () => now,
    })

    assert.equal(observed.userId, 'user-1')
    assert.equal(observed.tokenHash, 'hashed-local-token')
    assert.equal(observed.expiresAt.getTime(), now + PASSWORD_RESET_TOKEN_TTL_MS)
    assert.equal(observed.recipient, 'member@example.test')
    assert.equal(
      observed.resetUrl,
      'https://jing913.github.io/movune/reset-password?token=raw-local-token',
    )
    assert.doesNotMatch(observed.tokenHash, /raw-local-token/)
  })

  it('does not create a token or send mail for a nonexistent account', async () => {
    let tokenWrites = 0
    let deliveries = 0
    await issuePasswordReset('missing@example.test', {
      findUserByEmail: async () => null,
      upsertResetToken: async () => {
        tokenWrites += 1
      },
      sendResetEmail: async () => {
        deliveries += 1
      },
    })
    assert.equal(tokenWrites, 0)
    assert.equal(deliveries, 0)
  })

  it('returns the same generic response whether processing finds an account or not', async () => {
    const scenarios = [
      () =>
        issuePasswordReset('member@example.test', {
          findUserByEmail: async () => ({ id: 'user-1', email: 'member@example.test' }),
          upsertResetToken: async () => {},
          createResetUrl: () => 'https://example.test/reset-password?token=mock-only',
          sendResetEmail: async () => {},
        }),
      () =>
        issuePasswordReset('missing@example.test', {
          findUserByEmail: async () => null,
        }),
    ]

    for (const processRequest of scenarios) {
      const { response, result } = createResponse()
      await createForgotPasswordHandler(processRequest)(
        { body: { email: 'member@example.test' } },
        response,
      )
      assert.equal(result.statusCode, 200)
      assert.deepEqual(result.body, { message: FORGOT_PASSWORD_MESSAGE })
    }
  })

  it('logs only safe mail failure fields while keeping the public response generic', async () => {
    const originalError = console.error
    const records = []
    console.error = (...values) => records.push(values)
    const secret = 'raw-token-or-password-value'
    const failure = new EmailDeliveryError(
      'authentication',
      {
        providerCode: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
        timeoutType: null,
      },
      new Error(secret),
    )

    try {
      const { response, result } = createResponse()
      await createForgotPasswordHandler(async () => {
        throw failure
      })({ body: { email: 'member@example.test' } }, response)
      await new Promise((resolve) => setImmediate(resolve))

      assert.deepEqual(result.body, { message: FORGOT_PASSWORD_MESSAGE })
      assert.equal(records.length, 1)
      const serialized = JSON.stringify(records)
      assert.match(serialized, /authentication|EAUTH/)
      assert.doesNotMatch(serialized, new RegExp(secret))
      assert.doesNotMatch(serialized, /member@example\.test/)
    } finally {
      console.error = originalError
    }
  })

  it('rejects expired or already-consumed reset tokens with the existing generic message', async () => {
    let query
    PasswordResetToken.findOneAndDelete = async (candidate) => {
      query = candidate
      return null
    }
    const { response, result } = createResponse()

    await resetPassword(
      {
        body: {
          token: 'expired-or-consumed-token',
          password: 'new-password',
          passwordConfirmation: 'new-password',
        },
      },
      response,
    )

    assert.equal(result.statusCode, 400)
    assert.deepEqual(result.body, { message: INVALID_RESET_TOKEN_MESSAGE })
    assert.equal(query.tokenHash.length, 64)
    assert.ok(query.expiresAt.$gt instanceof Date)
  })

  it('consumes a valid token once, saves the new password and revokes all refresh sessions', async () => {
    let tokenConsumptionCount = 0
    let saveCount = 0
    let refreshDeleteFilter
    const user = {
      _id: 'user-1',
      password: 'old-password',
      async save() {
        saveCount += 1
      },
    }
    PasswordResetToken.findOneAndDelete = async () => {
      tokenConsumptionCount += 1
      return { user: 'user-1' }
    }
    User.findById = async () => user
    RefreshToken.deleteMany = async (filter) => {
      refreshDeleteFilter = filter
      return { acknowledged: true, deletedCount: 2 }
    }
    const { response, result } = createResponse()

    await resetPassword(
      {
        body: {
          token: 'valid-reset-token',
          password: 'replacement-password',
          passwordConfirmation: 'replacement-password',
        },
      },
      response,
    )

    assert.equal(tokenConsumptionCount, 1)
    assert.equal(user.password, 'replacement-password')
    assert.equal(saveCount, 1)
    assert.deepEqual(refreshDeleteFilter, { user: 'user-1' })
    assert.equal(result.statusCode, 200)
    assert.deepEqual(result.body, { message: '密碼重設成功，請重新登入' })
  })
})
