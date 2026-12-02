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

  it('renders the operator-approved publication candidate and preserves its public links', async () => {
    const policy = await source('../src/views/PrivacyPolicyView.vue')
    const visibleText = policy.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    for (const content of [
      'Movune 重視你的個人資料與隱私權',
      '二、我們蒐集的個人資料',
      '三、個人資料的利用目的與方式',
      '六、外部服務提供者及資料利用地區',
      '七、Cookie 與登入驗證',
      'Movune 為個人開發及營運的電影探索與社群互動平台',
      '五、帳號安全與系統郵件',
      'Movune 使用 Brevo 提供的交易型電子郵件服務',
      '必要的收件地址及郵件內容將由 Brevo 進行處理',
      '實際寄件地址可能由郵件服務提供者配置或調整',
      '尚未提供自助帳號刪除或完整個人資料匯出功能',
      '生效日期：［正式發布日期］（目前尚未發布）',
    ]) {
      assert.match(visibleText, new RegExp(content))
    }
    assert.match(policy, /href="mailto:movune\.app@gmail\.com"/)
    assert.match(
      policy,
      /name: 'Brevo'[\s\S]*privacy: 'https:\/\/www\.brevo\.com\/legal\/privacypolicy\/'/,
    )
    assert.doesNotMatch(
      policy,
      /Google Gmail API|gmail\.send|Limited Use|Google API Services User Data Policy/,
    )
    assert.equal((policy.match(/privacy:/g) ?? []).length, 6)
    assert.equal((policy.match(/<h2 id="privacy-/g) ?? []).length, 10)
    assert.doesNotMatch(
      policy,
      /正式公開前仍應由營運者完成法律內容審閱|營運者法定姓名|組織登記或地址/,
    )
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
