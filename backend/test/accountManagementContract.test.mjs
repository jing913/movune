import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'
import { EmailChangeVerification } from '../dist/models/emailChangeVerificationModel.js'

const source = (path) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-03 account management contract', () => {
  it('defines single-user, canonical-email, token and expiry indexes without automatic creation', () => {
    const options = EmailChangeVerification.schema.options
    assert.equal(options.autoIndex, false)
    assert.equal(options.autoCreate, false)
    assert.deepEqual(EmailChangeVerification.schema.indexes(), [
      [{ user: 1 }, { unique: true }],
      [{ canonicalEmail: 1 }, { unique: true }],
      [{ tokenHash: 1 }, { unique: true }],
      [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
    ])
  })

  it('keeps password, email and avatar mutations as separate authenticated routes', async () => {
    const routes = await source('../src/routes/user.ts')
    assert.match(routes, /router\.post\('\/me\/password', sensitiveActionLimiter, requireAuth/)
    assert.match(routes, /router\.post\('\/me\/email-change', sensitiveActionLimiter, requireAuth/)
    assert.match(routes, /router\.post\('\/email-change\/verify', sensitiveActionLimiter/)
    assert.match(routes, /'\/me\/avatar',[\s\S]*requireAuth[\s\S]*express\.raw/)
  })

  it('uses one transaction for claim retirement, activation, user update and session revocation', async () => {
    const controller = await source('../src/controllers/accountController.ts')
    assert.match(controller, /mongoose\.connection\.transaction/)
    assert.match(controller, /state: 'reserved'/)
    assert.match(controller, /state: 'active'/)
    assert.match(controller, /RefreshToken\.deleteMany/)
    assert.match(controller, /EMAIL_CHANGE_TOKEN_TTL_MS = 30 \* 60 \* 1000/)
    assert.doesNotMatch(controller, /console\.(?:log|error).*token/i)
  })
})
