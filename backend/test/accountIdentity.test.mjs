import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveLoginOwner } from '../dist/services/loginIdentityService.js'
import {
  validateAvatarAsset,
  uploadAvatarAsset,
  AvatarAssetError,
} from '../dist/services/avatarAssetService.js'

describe('Phase 12 account identity', () => {
  it('resolves account and Email through active canonical IdentifierClaims only', async () => {
    const queries = []
    const lookup = async (query) => {
      queries.push(query)
      return { ownerUserId: 'owner-1' }
    }
    assert.equal(await resolveLoginOwner('Jos\u00e9_01', lookup), 'owner-1')
    assert.equal(await resolveLoginOwner(' Mixed.Case@Example.COM ', lookup), 'owner-1')
    assert.deepEqual(queries, [
      { kind: 'username', canonicalKey: 'jos\u00e9_01', state: 'active' },
      { kind: 'email', canonicalKey: 'mixed.case@example.com', state: 'active' },
    ])
  })

  it('accepts only bounded JPEG, PNG, and WebP image content', () => {
    assert.doesNotThrow(() =>
      validateAvatarAsset(Buffer.from([0xff, 0xd8, 0xff, 0x00]), 'image/jpeg'),
    )
    assert.throws(
      () => validateAvatarAsset(Buffer.from('not an image'), 'image/png'),
      AvatarAssetError,
    )
    assert.throws(() => validateAvatarAsset(Buffer.alloc(1), 'image/gif'), AvatarAssetError)
  })

  it('uses deterministic mock upload without calling an external provider', async () => {
    let called = false
    const body = Buffer.from([0xff, 0xd8, 0xff, 0x00])
    const result = await uploadAvatarAsset(
      'user-1',
      body,
      'image/jpeg',
      {
        AVATAR_PROVIDER_MODE: 'mock',
      },
      async () => {
        called = true
        throw new Error('unexpected external call')
      },
    )
    assert.equal(called, false)
    assert.equal(result.publicId, 'movune/avatars/user-1')
    assert.match(result.url, /^https:\/\/res\.cloudinary\.com\/movune-mock\//)
  })

  it('fails safely when optional provider configuration is unavailable', async () => {
    await assert.rejects(
      uploadAvatarAsset('user-1', Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg', {}),
      AvatarAssetError,
    )
  })
})
