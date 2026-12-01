import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, afterEach, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import axios, { AxiosError } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { createServer, type ViteDevServer } from 'vite'

type ApiModule = typeof import('../src/services/api.ts')
type UserStoreModule = typeof import('../src/stores/user.ts')

let vite: ViteDevServer
let apiModule: ApiModule
let userStoreModule: UserStoreModule
const activeStores: ReturnType<UserStoreModule['useUserStore']>[] = []

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  ;[apiModule, userStoreModule] = await Promise.all([
    vite.ssrLoadModule('/src/services/api.ts') as Promise<ApiModule>,
    vite.ssrLoadModule('/src/stores/user.ts') as Promise<UserStoreModule>,
  ])
})

after(async () => {
  await vite.close()
})

afterEach(async () => {
  const originalPost = apiModule.default.post
  apiModule.default.post = (async () => ({ data: {} })) as typeof apiModule.default.post
  try {
    await Promise.all(activeStores.splice(0).map((store) => store.logout()))
  } finally {
    apiModule.default.post = originalPost
  }
})

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

const user = {
  _id: '507f1f77bcf86cd799439011',
  account: 'startup-user',
  displayName: 'Startup User',
  email: 'startup@example.com',
  role: 'user' as const,
  capabilities: {
    viewMembers: false,
    viewReports: false,
    reviewCases: false,
    enforceMembers: false,
    manageAnnouncements: false,
  },
}

function createStore() {
  setActivePinia(createPinia())
  const store = userStoreModule.useUserStore()
  activeStores.push(store)
  return store
}

describe('WP-12-01 startup reliability', () => {
  it('uses finite API timeouts sized for ordinary requests and a Render cold-start refresh', () => {
    assert.equal(apiModule.API_REQUEST_TIMEOUT_MS, 20_000)
    assert.equal(apiModule.AUTH_REFRESH_TIMEOUT_MS, 45_000)
    assert.equal(apiModule.default.defaults.timeout, 20_000)
    assert.equal(apiModule.authClient.defaults.timeout, 45_000)
  })

  it('classifies an unauthenticated refresh 401 as anonymous without a startup error', async () => {
    const originalPost = apiModule.authClient.post
    apiModule.authClient.post = (async () => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new axios.AxiosHeaders() },
        data: { message: 'Invalid refresh token' },
      })
    }) as typeof apiModule.authClient.post

    try {
      const store = createStore()
      await store.restoreAuth()
      assert.equal(store.authInitializationStatus, 'anonymous')
      assert.equal(store.authInitializationError, null)
      assert.equal(store.isAuthLoading, false)
    } finally {
      apiModule.authClient.post = originalPost
    }
  })

  it('classifies timeout as a recoverable error and succeeds on one deliberate retry', async () => {
    const originalPost = apiModule.authClient.post
    const originalGet = apiModule.authClient.get
    let attempts = 0
    apiModule.authClient.post = (async () => {
      attempts += 1
      if (attempts === 1) throw new AxiosError('timeout', 'ECONNABORTED')
      return { data: { accessToken: 'restored-token' } }
    }) as typeof apiModule.authClient.post
    apiModule.authClient.get = (async () => ({ data: { user } })) as typeof apiModule.authClient.get

    try {
      const store = createStore()
      await store.restoreAuth()
      assert.equal(store.authInitializationStatus, 'error')
      assert.equal(store.authInitializationError, 'timeout')

      await store.retryAuthRestore()
      assert.equal(store.authInitializationStatus, 'authenticated')
      assert.equal(store.currentUser?._id, user._id)
      assert.equal(attempts, 2)
    } finally {
      apiModule.authClient.post = originalPost
      apiModule.authClient.get = originalGet
    }
  })

  it('deduplicates concurrent startup refresh calls', async () => {
    const originalPost = apiModule.authClient.post
    const originalGet = apiModule.authClient.get
    let resolveRefresh!: (value: { data: { accessToken: string } }) => void
    let attempts = 0
    apiModule.authClient.post = (() => {
      attempts += 1
      return new Promise((resolve) => {
        resolveRefresh = resolve
      })
    }) as typeof apiModule.authClient.post
    apiModule.authClient.get = (async () => ({ data: { user } })) as typeof apiModule.authClient.get

    try {
      const store = createStore()
      const first = store.restoreAuth()
      const second = store.restoreAuth()
      assert.equal(attempts, 1)
      resolveRefresh({ data: { accessToken: 'unused' } })
      await Promise.all([first, second])
      assert.equal(attempts, 1)
    } finally {
      apiModule.authClient.post = originalPost
      apiModule.authClient.get = originalGet
    }
  })

  it('does not let a stale startup restoration overwrite a newer login', async () => {
    const originalApiPost = apiModule.default.post
    const originalAuthPost = apiModule.authClient.post
    const originalGet = apiModule.authClient.get
    let resolveRestore!: (value: { data: { accessToken: string } }) => void
    apiModule.default.post = (async () => ({
      data: { accessToken: 'login-token' },
    })) as typeof apiModule.default.post
    apiModule.authClient.post = (() =>
      new Promise((resolve) => {
        resolveRestore = resolve
      })) as typeof apiModule.authClient.post
    apiModule.authClient.get = (async (_url, config) => ({
      data: {
        user: {
          ...user,
          displayName:
            config?.headers?.Authorization === 'Bearer login-token' ? 'New Login' : 'Stale Restore',
        },
      },
    })) as typeof apiModule.authClient.get

    try {
      const store = createStore()
      const restoration = store.restoreAuth()
      await store.login('startup@example.com', 'password')
      resolveRestore({ data: { accessToken: 'restore-token' } })
      await restoration
      assert.equal(store.authInitializationStatus, 'authenticated')
      assert.equal(store.currentUser?.displayName, 'New Login')
    } finally {
      apiModule.default.post = originalApiPost
      apiModule.authClient.post = originalAuthPost
      apiModule.authClient.get = originalGet
    }
  })

  it('keeps protected routing guarded during hydration and provides a recoverable error route', async () => {
    const [main, app, router, index] = await Promise.all([
      source('../src/main.ts'),
      source('../src/App.vue'),
      source('../src/router/index.ts'),
      source('../index.html'),
    ])
    assert.match(main, /void userStore\.restoreAuth\(\)[\s\S]*app\.mount\('#app'\)/)
    assert.doesNotMatch(main, /Promise\.all\([\s\S]*app\.mount/)
    assert.match(app, /authInitializationStatus === 'loading'/)
    assert.match(app, /authInitializationStatus === 'error'/)
    assert.match(app, /retryAuthRestore/)
    assert.match(router, /if \(userStore\.isAuthLoading\)[\s\S]*await userStore\.restoreAuth\(\)/)
    assert.match(router, /authInitializationStatus === 'error'[\s\S]*startup: 'unavailable'/)
    assert.match(router, /to\.meta\.requiresAuth && !userStore\.isLoggedIn/)
    assert.match(index, /initial-startup-shell/)
    assert.match(index, /%BASE_URL%favicon\.svg/)
  })
})
