import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-06 registration privacy consent', () => {
  it('starts unchecked and requires an explicit affirmative action', async () => {
    const dialog = await source('../src/components/auth/LoginDialog.vue')
    assert.match(dialog, /privacyPolicyAccepted: false/)
    assert.match(
      dialog,
      /privacyPolicyAccepted:[\s\S]*oneOf\(\[true\], '請先閱讀並同意隱私權政策。'\)/,
    )
    assert.match(dialog, /mode === 'register' && privacyPolicyAccepted !== true/)
    assert.match(dialog, /if \(values\.privacyPolicyAccepted !== true\) return/)
  })

  it('keeps the validation error relationship without redundant helper copy', async () => {
    const dialog = await source('../src/components/auth/LoginDialog.vue')
    assert.doesNotMatch(dialog, /必填：勾選後才能註冊。/)
    assert.doesNotMatch(dialog, /auth-privacy-policy-requirement/)
    assert.match(dialog, /aria-describedby="auth-privacy-policy-error"/)
  })

  it('presents the exact approved wording and a deployment-aware new-tab link', async () => {
    const dialog = await source('../src/components/auth/LoginDialog.vue')
    const normalized = dialog.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
    assert.match(
      normalized,
      /我已閱讀並了解 Movune 的 隱私權政策，並同意 Movune 依該政策所述之目的及方式蒐集、處理與利用我的個人資料。/,
    )
    assert.match(dialog, /privacyPolicyUrl = `\$\{import\.meta\.env\.BASE_URL\}privacy-policy/)
    assert.match(dialog, /target="_blank"/)
    assert.match(dialog, /rel="noopener noreferrer"/)
    assert.match(dialog, /@click\.stop/)
  })

  it('sends only affirmative consent with the policy version presented', async () => {
    const [store, version] = await Promise.all([
      source('../src/stores/user.ts'),
      source('../src/constants/privacyPolicy.ts'),
    ])
    assert.match(version, /PRIVACY_POLICY_VERSION = '1\.0'/)
    assert.match(store, /privacyPolicyAccepted: true/)
    assert.match(store, /privacyPolicyAccepted,[\s\S]*privacyPolicyVersion: PRIVACY_POLICY_VERSION/)
  })
})
