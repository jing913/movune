import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import api, {
  beginAuthIdentityTransition,
  configureApiAuth,
  getAuthenticatedUserWithUncommittedToken,
  refreshAccessToken,
  withUncommittedAuthIdentity,
} from '@/services/api'
import { updateProfile as updateProfileRequest, type User } from '@/services/users'
import { connectRealtime, disconnectRealtime } from '@/services/realtime'
import {
  createAuthenticatedIdentityState,
  logoutAuthenticatedIdentity,
} from '@/services/realtimeSession'
import { PRIVACY_POLICY_VERSION } from '@/constants/privacyPolicy'

interface ApiMessageResponse {
  message: string
}

export type AuthInitializationStatus = 'loading' | 'authenticated' | 'anonymous' | 'error'

export const useUserStore = defineStore('user', () => {
  const authIdentity = createAuthenticatedIdentityState<User>({
    connect: connectRealtime,
    disconnect: disconnectRealtime,
  })
  const { currentUser, accessToken } = authIdentity
  // 登入狀態確認
  const isAuthLoading = ref(true)
  const authInitializationStatus = ref<AuthInitializationStatus>('loading')
  const authInitializationError = ref<'timeout' | 'network' | null>(null)
  let restoreAuthPromise: Promise<void> | null = null
  let authInitializationVersion = 0

  configureApiAuth({
    getAccessToken: () => accessToken.value,
    setAccessToken: authIdentity.setVerifiedAccessToken,
  })

  // 登入狀態
  const isLoggedIn = computed(() => {
    return Boolean(currentUser.value)
  })

  // 設定使用者
  function setUser(user: User) {
    currentUser.value = user
    authInitializationStatus.value = 'authenticated'
    authInitializationError.value = null
  }

  // 登出
  async function logout() {
    authInitializationVersion += 1
    await logoutAuthenticatedIdentity(beginAuthIdentityTransition, authIdentity, async () =>
      api.post('/api/auth/logout'),
    )
    isAuthLoading.value = false
    authInitializationStatus.value = 'anonymous'
    authInitializationError.value = null
  }

  async function restoreAuth() {
    if (!isAuthLoading.value) return
    if (restoreAuthPromise) return restoreAuthPromise

    const initializationVersion = ++authInitializationVersion
    restoreAuthPromise = (async () => {
      try {
        await withUncommittedAuthIdentity(() =>
          authIdentity.login(refreshAccessToken, getAuthenticatedUserWithUncommittedToken<User>),
        )
        if (initializationVersion !== authInitializationVersion) return
        authInitializationStatus.value = 'authenticated'
        authInitializationError.value = null
      } catch (error) {
        if (initializationVersion !== authInitializationVersion) return
        authIdentity.clear()
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          authInitializationStatus.value = 'anonymous'
          authInitializationError.value = null
        } else {
          authInitializationStatus.value = 'error'
          authInitializationError.value =
            axios.isAxiosError(error) &&
            (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')
              ? 'timeout'
              : 'network'
        }
      } finally {
        if (initializationVersion === authInitializationVersion) isAuthLoading.value = false
        restoreAuthPromise = null
      }
    })()

    return restoreAuthPromise
  }

  async function retryAuthRestore() {
    if (restoreAuthPromise) return restoreAuthPromise
    isAuthLoading.value = true
    authInitializationStatus.value = 'loading'
    authInitializationError.value = null
    return restoreAuth()
  }

  async function login(identifier: string, password: string, rememberMe = false) {
    authInitializationVersion += 1
    await withUncommittedAuthIdentity(() =>
      authIdentity.login(
        async () =>
          (await api.post('/api/auth/login', { identifier, password, rememberMe })).data
            .accessToken,
        getAuthenticatedUserWithUncommittedToken<User>,
      ),
    )
    isAuthLoading.value = false
    authInitializationStatus.value = 'authenticated'
    authInitializationError.value = null
  }

  async function register(
    account: string,
    email: string,
    password: string,
    privacyPolicyAccepted: true,
  ) {
    await api.post('/api/auth/register', {
      account,
      email,
      password,
      privacyPolicyAccepted,
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
    })
  }

  async function forgotPassword(email: string) {
    const response = await api.post<ApiMessageResponse>('/api/auth/forgot-password', { email })
    return response.data.message
  }

  async function resetPassword(token: string, password: string, passwordConfirmation: string) {
    const response = await api.post<ApiMessageResponse>('/api/auth/reset-password', {
      token,
      password,
      passwordConfirmation,
    })
    return response.data.message
  }

  async function updateProfile(profile: { displayName: string; bio: string }) {
    if (!accessToken.value) throw new Error('Access token is required')
    const user = await updateProfileRequest(profile, accessToken.value)
    currentUser.value = user
    return user
  }

  return {
    currentUser,
    isLoggedIn,
    setUser,
    logout,
    isAuthLoading,
    authInitializationStatus,
    authInitializationError,
    restoreAuth,
    retryAuthRestore,
    login,
    register,
    forgotPassword,
    resetPassword,
    updateProfile,
    accessToken,
  }
})
