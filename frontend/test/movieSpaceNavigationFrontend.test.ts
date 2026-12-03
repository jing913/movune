import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-04 movie space and member navigation', () => {
  it('routes the owner movie space to the shared public presentation instead of a favorites query', async () => {
    const [router, navbar, movieSpace] = await Promise.all([
      source('../src/router/index.ts'),
      source('../src/components/AppNavbar.vue'),
      source('../src/views/PublicMovieSpaceView.vue'),
    ])

    assert.match(router, /path: '\/my-movie-space'[\s\S]*component: PublicMovieSpaceView/)
    assert.match(navbar, /to="\/my-movie-space"[\s\S]*我的電影空間/)
    assert.doesNotMatch(navbar, /to="\/movie-space\?view=favorites"[\s\S]*我的電影空間/)
    assert.match(movieSpace, /route\.name === 'my-movie-space'/)
    assert.match(movieSpace, /管理我的收藏/)
    assert.match(movieSpace, /管理收藏清單/)
    assert.match(movieSpace, /編輯個人資料/)
  })

  it('keeps the member menu to the four locked destinations', async () => {
    const navbar = await source('../src/components/AppNavbar.vue')
    const desktopMenu = navbar.slice(
      navbar.indexOf('id="user-menu"'),
      navbar.indexOf('</template>', navbar.indexOf('id="user-menu"')),
    )

    for (const label of ['會員中心', '我的電影空間', '帳號設定', '登出']) {
      assert.match(desktopMenu, new RegExp(label))
    }
    assert.doesNotMatch(desktopMenu, /正式警告紀錄|違規紀錄|管理員後台/)
  })

  it('keeps the member profile read-only and relocates violation records into member center', async () => {
    const [memberCenter, violations, router] = await Promise.all([
      source('../src/views/MovieSpaceView.vue'),
      source('../src/views/EnforcementNoticesView.vue'),
      source('../src/router/index.ts'),
    ])

    assert.match(memberCenter, /編輯個人資料/)
    assert.match(memberCenter, /to="\/account-settings"/)
    assert.doesNotMatch(memberCenter, /saveProfile|displayNameInput|bioInput/)
    assert.match(memberCenter, /to="\/account\/violations"[\s\S]*違規紀錄/)
    assert.match(memberCenter, /帳號管理/)
    assert.match(memberCenter, /訊息互動/)
    assert.match(violations, /<MemberCenterLayout active="violations">/)
    assert.match(router, /path: '\/account\/violations'/)
    assert.match(router, /path: '\/account\/enforcement-notices'[\s\S]*redirect:/)
  })
})
