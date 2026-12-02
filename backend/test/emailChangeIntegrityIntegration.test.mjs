import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { Types } from 'mongoose'
import { verifyEmailChange } from '../dist/controllers/accountController.js'
import { EmailChangeVerification } from '../dist/models/emailChangeVerificationModel.js'
import { IdentifierClaim } from '../dist/models/identifierClaimModel.js'
import { RefreshToken } from '../dist/models/refreshTokenModel.js'
import { User } from '../dist/models/userModel.js'
import { hash } from '../dist/utils/refreshToken.js'
import { createDatabaseTestHarness } from './helpers/databaseHarness.mjs'

describe('Phase 12 email-change dedicated-database integrity', { timeout: 120_000 }, () => {
  const harness = createDatabaseTestHarness()
  const userIds = new Set()
  const canonicalKeys = new Set()
  let prefix
  let sequence = 0

  const nextIdentity = (label) => {
    sequence += 1
    return {
      account: `${label}${prefix}${sequence}`,
      email: `${label}-${prefix}-${sequence}@test.invalid`,
    }
  }

  const createIdentity = async (label) => {
    const identity = nextIdentity(label)
    const user = await User.create({ ...identity, password: 'password123' })
    userIds.add(user._id.toString())
    const emailKey = identity.email.toLowerCase()
    const usernameKey = identity.account.toLowerCase()
    canonicalKeys.add(emailKey)
    canonicalKeys.add(usernameKey)
    await IdentifierClaim.create([
      { kind: 'email', canonicalKey: emailKey, ownerUserId: user._id, state: 'active' },
      { kind: 'username', canonicalKey: usernameKey, ownerUserId: user._id, state: 'active' },
    ])
    return { user, emailKey, usernameKey }
  }

  const invokeVerification = async (token) => {
    let statusCode = 200
    let result
    let nextError
    const response = {
      status(value) {
        statusCode = value
        return this
      },
      json(body) {
        result = { statusCode, body }
        return this
      },
    }
    await verifyEmailChange({ body: { token } }, response, (error) => {
      nextError = error
    })
    if (nextError) throw nextError
    return result
  }

  before(async () => {
    await harness.connect()
    await harness.prepareIndexes([User, IdentifierClaim, EmailChangeVerification])
    prefix = harness.runId.replaceAll('-', '').slice(0, 8)
    harness.registerCleanup(async () => {
      const users = [...userIds].map((id) => new Types.ObjectId(id))
      if (users.length > 0) {
        await RefreshToken.deleteMany({ user: { $in: users } })
        await EmailChangeVerification.deleteMany({ user: { $in: users } })
        await User.deleteMany({ _id: { $in: users } })
      }
      if (canonicalKeys.size > 0) {
        await IdentifierClaim.deleteMany({ canonicalKey: { $in: [...canonicalKeys] } })
      }
    })
  })

  after(async () => {
    try {
      if (harness.ready) await harness.runCleanup()
    } finally {
      await harness.close()
    }
  })

  it('creates and enforces the four declared verification indexes', async () => {
    const indexes = await EmailChangeVerification.collection.indexes()
    const relevant = Object.fromEntries(
      indexes
        .filter(({ name }) =>
          ['user_1', 'canonicalEmail_1', 'tokenHash_1', 'expiresAt_1'].includes(name),
        )
        .map(({ name, key, unique, expireAfterSeconds }) => [
          name,
          { key, unique: unique === true, expireAfterSeconds: expireAfterSeconds ?? null },
        ]),
    )
    assert.deepEqual(relevant, {
      user_1: { key: { user: 1 }, unique: true, expireAfterSeconds: null },
      canonicalEmail_1: {
        key: { canonicalEmail: 1 },
        unique: true,
        expireAfterSeconds: null,
      },
      tokenHash_1: { key: { tokenHash: 1 }, unique: true, expireAfterSeconds: null },
      expiresAt_1: { key: { expiresAt: 1 }, unique: false, expireAfterSeconds: 0 },
    })
  })

  it('allows only one concurrent pending reservation for a canonical email', async () => {
    const first = await createIdentity('pendinga')
    const second = await createIdentity('pendingb')
    const canonicalEmail = `shared-${prefix}@test.invalid`
    canonicalKeys.add(canonicalEmail)
    const requests = [first, second].map(({ user }, index) =>
      EmailChangeVerification.create({
        user: user._id,
        email: canonicalEmail,
        canonicalEmail,
        tokenHash: hash(`pending-${prefix}-${index}`),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      }),
    )
    const results = await Promise.allSettled(requests)
    assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1)
    const rejected = results.find(({ status }) => status === 'rejected')
    assert.equal(rejected.reason.code, 11000)
    assert.equal(await EmailChangeVerification.countDocuments({ canonicalEmail }), 1)
  })

  it('atomically changes email, preserves username, consumes the token and revokes refresh sessions', async () => {
    const { user, emailKey, usernameKey } = await createIdentity('success')
    const newEmail = `new-${prefix}-${sequence}@test.invalid`
    canonicalKeys.add(newEmail)
    const token = `success-${prefix}`
    await EmailChangeVerification.create({
      user: user._id,
      email: newEmail,
      canonicalEmail: newEmail,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    })
    await RefreshToken.create({
      user: user._id,
      refreshToken: hash(`refresh-${prefix}`),
      expiresAt: new Date(Date.now() + 60_000),
      rememberMe: false,
    })

    assert.equal((await invokeVerification(token)).statusCode, 200)
    assert.equal((await User.findById(user._id).lean()).email, newEmail)
    assert.equal(
      await IdentifierClaim.countDocuments({
        kind: 'username',
        canonicalKey: usernameKey,
        ownerUserId: user._id,
        state: 'active',
      }),
      1,
    )
    assert.equal(
      await IdentifierClaim.countDocuments({
        kind: 'email',
        canonicalKey: emailKey,
        state: 'reserved',
      }),
      1,
    )
    assert.equal(
      await IdentifierClaim.countDocuments({
        kind: 'email',
        canonicalKey: newEmail,
        state: 'active',
      }),
      1,
    )
    assert.equal(await EmailChangeVerification.countDocuments({ user: user._id }), 0)
    assert.equal(await RefreshToken.countDocuments({ user: user._id }), 0)
    assert.equal((await invokeVerification(token)).statusCode, 400)
  })

  it('rejects expired and superseded tokens before TTL cleanup', async () => {
    const expired = await createIdentity('expired')
    const expiredToken = `expired-${prefix}`
    await EmailChangeVerification.create({
      user: expired.user._id,
      email: `expired-new-${prefix}@test.invalid`,
      canonicalEmail: `expired-new-${prefix}@test.invalid`,
      tokenHash: hash(expiredToken),
      expiresAt: new Date(Date.now() - 1_000),
    })
    assert.equal((await invokeVerification(expiredToken)).statusCode, 400)
    assert.equal(await EmailChangeVerification.countDocuments({ user: expired.user._id }), 1)

    const superseded = await createIdentity('superseded')
    const oldToken = `old-${prefix}`
    const newToken = `new-${prefix}`
    const newEmail = `superseded-new-${prefix}@test.invalid`
    canonicalKeys.add(newEmail)
    await EmailChangeVerification.findOneAndUpdate(
      { user: superseded.user._id },
      {
        user: superseded.user._id,
        email: newEmail,
        canonicalEmail: newEmail,
        tokenHash: hash(oldToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
      { upsert: true },
    )
    await EmailChangeVerification.findOneAndUpdate(
      { user: superseded.user._id },
      { tokenHash: hash(newToken) },
    )
    assert.equal((await invokeVerification(oldToken)).statusCode, 400)
    assert.equal(await EmailChangeVerification.countDocuments({ user: superseded.user._id }), 1)
  })

  it('rolls back token deletion and all identity changes when activation conflicts', async () => {
    const source = await createIdentity('rollbacksource')
    const owner = await createIdentity('rollbackowner')
    const token = `rollback-${prefix}`
    await EmailChangeVerification.create({
      user: source.user._id,
      email: owner.user.email,
      canonicalEmail: owner.emailKey,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    })
    await RefreshToken.create({
      user: source.user._id,
      refreshToken: hash(`rollback-refresh-${prefix}`),
      expiresAt: new Date(Date.now() + 60_000),
      rememberMe: true,
    })

    assert.equal((await invokeVerification(token)).statusCode, 409)
    assert.equal((await User.findById(source.user._id).lean()).email, source.user.email)
    assert.equal(
      await IdentifierClaim.countDocuments({
        kind: 'email',
        canonicalKey: source.emailKey,
        ownerUserId: source.user._id,
        state: 'active',
      }),
      1,
    )
    assert.equal(await EmailChangeVerification.countDocuments({ tokenHash: hash(token) }), 1)
    assert.equal(await RefreshToken.countDocuments({ user: source.user._id }), 1)
  })
})
