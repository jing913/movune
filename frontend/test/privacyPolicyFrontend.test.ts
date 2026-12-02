import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-06 public privacy policy', () => {
  it('provides one anonymous public route and bypasses backend auth hydration for that route', async () => {
    const [app, router] = await Promise.all([
      source('../src/App.vue'),
      source('../src/router/index.ts'),
    ])
    assert.match(
      app,
      /isStandalonePublicPage[\s\S]*route\.name === 'privacy-policy'[\s\S]*<DefaultLayout v-if="isStandalonePublicPage"/,
    )
    assert.match(router, /path: '\/privacy-policy'[\s\S]*name: 'privacy-policy'/)
    assert.match(router, /name: 'privacy-policy'[\s\S]*component: PrivacyPolicyView/)
    assert.doesNotMatch(
      router,
      /path: '\/privacy-policy'[\s\S]{0,180}meta:\s*\{\s*requiresAuth:\s*true/,
    )
    assert.match(router, /if \(to\.name === 'privacy-policy'\)\s*\{\s*return\s*\}/)
    assert.match(router, /if \(userStore\.isAuthLoading\)[\s\S]*await userStore\.restoreAuth\(\)/)
  })

  it('keeps the approved TMDB attribution and adds only one accessible policy link', async () => {
    const footer = await source('../src/components/AppFooter.vue')
    assert.match(footer, /Movie data provided by/)
    assert.match(footer, /src="\/tmdb-logo\.svg"/)
    assert.match(
      footer,
      /This product uses the TMDB API but is not endorsed or certified by TMDB\./,
    )
    assert.match(footer, /<RouterLink[\s\S]*to="\/privacy-policy"[\s\S]*Privacy Policy/)
    assert.match(footer, /focus-visible:outline-focus-ring/)
    assert.doesNotMatch(footer, /Terms of Service|About|Copyright|Social/)
  })

  it('discloses the implemented data categories, Gmail Limited Use and legal-review boundary', async () => {
    const policy = await source('../src/views/PrivacyPolicyView.vue')
    for (const content of [
      '帳號與安全資料',
      '電影與社群活動',
      '直接訊息',
      '違規處置',
      'Google API Services User Data Policy',
      'Limited Use',
      'gmail.send',
      '一般Movune會員不需要授權自己的Google帳號',
      '現有產品未提供通用的自助帳號刪除或完整資料匯出功能',
      '正式公開前仍應由營運者完成法律內容審閱',
    ]) {
      assert.match(policy, new RegExp(content))
    }
    assert.doesNotMatch(policy, /端對端加密[^。]*提供|法律顧問|Google[^。]*背書Movune/)
  })

  it('uses the existing GitHub Pages SPA fallback for direct route refreshes', async () => {
    const [router, packageJson, fallback] = await Promise.all([
      source('../src/router/index.ts'),
      source('../package.json'),
      source('../scripts/create-pages-fallback.mjs'),
    ])
    assert.match(router, /createWebHistory\(import\.meta\.env\.BASE_URL\)/)
    assert.match(packageJson, /"postbuild": "node scripts\/create-pages-fallback\.mjs"/)
    assert.match(fallback, /copyFile[\s\S]*index\.html[\s\S]*404\.html/)
  })
})
