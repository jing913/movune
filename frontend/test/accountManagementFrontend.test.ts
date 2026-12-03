import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-03 account management frontend', () => {
  it('provides the protected dedicated settings and public verification routes', async () => {
    const router = await source('../src/router/index.ts')
    assert.match(router, /path: '\/account-settings'[\s\S]*requiresAuth: true/)
    assert.match(router, /path: '\/verify-email'/)
  })

  it('uses locked terminology and keeps account read-only and sensitive forms separate', async () => {
    const view = await source('../src/views/AccountSettingsView.vue')
    for (const term of [
      '帳號設定',
      '基本資料',
      '帳號安全',
      '暱稱',
      '個人資料與頭像',
      '個人簡介',
      '變更電子郵件',
      '變更密碼',
    ]) {
      assert.match(view, new RegExp(term))
    }
    assert.match(view, /currentPassword/)
    assert.match(view, /emailPassword/)
    assert.match(view, /data-testid="immutable-account"/)
    assert.doesNotMatch(view, /:model-value="store\.currentUser\?\.account"/)
    assert.match(view, /profileBusy/)
    assert.match(view, /emailBusy/)
    assert.match(view, /passwordBusy/)
    assert.match(view, /<MemberCenterLayout active="account-settings">/)
  })

  it('previews local files, restores defaults and renders a persisted custom avatar', async () => {
    const settings = await source('../src/views/AccountSettingsView.vue')
    const avatar = await source('../src/components/user/UserAvatar.vue')
    assert.match(settings, /URL\.createObjectURL/)
    assert.match(settings, /restoreDefaultAvatar/)
    assert.match(avatar, /props\.avatar \|\|/)
  })

  it('submits one account-or-email identifier and preserves registration helpers', async () => {
    const login = await source('../src/components/auth/LoginDialog.vue')
    assert.match(login, /帳號或電子郵件/)
    assert.match(login, /帳號建立後無法修改。/)
    assert.doesNotMatch(login, /用於登入與帳號安全。/)
    assert.match(login, /userStore\.login\(values\.identifier/)
  })
})
