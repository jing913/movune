import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('Security-link protection', () => {
  it('sets no-referrer before external resources and copies it into the Pages fallback', async () => {
    const [index, fallback] = await Promise.all([
      source('../index.html'),
      source('../scripts/create-pages-fallback.mjs'),
    ])
    const policyPosition = index.indexOf('<meta name="referrer" content="no-referrer" />')
    const externalResourcePosition = index.indexOf('https://fonts.googleapis.com')
    assert.ok(policyPosition > -1)
    assert.ok(externalResourcePosition > policyPosition)
    assert.match(fallback, /copyFile[\s\S]*index\.html[\s\S]*404\.html/)
  })

  it('keeps the reset token only in memory and removes it without dropping other URL state', async () => {
    const view = await source('../src/views/ResetPasswordView.vue')
    assert.match(view, /const resetToken = ref\(typeof route\.query\.token/)
    assert.match(view, /const query = \{ \.\.\.route\.query \}[\s\S]*delete query\.token/)
    assert.match(view, /router\.replace\(\{ path: route\.path, query, hash: route\.hash \}\)/)
    assert.match(view, /userStore\.resetPassword\([\s\S]*resetToken\.value/)
    assert.doesNotMatch(view, /localStorage|sessionStorage|document\.cookie/)
  })

  it('removes the email token before one intended verification request', async () => {
    const view = await source('../src/views/VerifyEmailView.vue')
    const cleanupPosition = view.indexOf('await router.replace')
    const requestPosition = view.indexOf('await verifyEmailChange')
    assert.ok(cleanupPosition > -1)
    assert.ok(requestPosition > cleanupPosition)
    assert.match(view, /const verificationToken = typeof route\.query\.token/)
    assert.match(view, /delete query\.token/)
    assert.equal((view.match(/verifyEmailChange\(verificationToken\)/g) ?? []).length, 1)
    assert.doesNotMatch(view, /localStorage|sessionStorage|document\.cookie/)
  })
})
