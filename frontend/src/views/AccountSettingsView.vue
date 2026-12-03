<script setup lang="ts">
import axios from 'axios'
import { computed, onBeforeUnmount, ref, type Ref } from 'vue'
import { EyeIcon, EyeOffIcon } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import MemberCenterLayout from '@/components/member/MemberCenterLayout.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import UserAvatar from '@/components/user/UserAvatar.vue'
import {
  changePassword,
  requestEmailChange,
  restoreDefaultAvatar,
  uploadAvatar,
} from '@/services/users'
import { useUserStore } from '@/stores/user'
import { useAuthDialogState } from '@/composables/useAuthDialogState'

type SettingsTab = 'profile' | 'security'

const store = useUserStore()
const route = useRoute()
const router = useRouter()
const { showPasswordChangeSuccess } = useAuthDialogState()
const activeTab = computed<SettingsTab>(() =>
  route.query.tab === 'security' ? 'security' : 'profile',
)
const displayName = ref(store.currentUser?.displayName ?? '')
const bio = ref(store.currentUser?.bio ?? '')
const currentPassword = ref('')
const newPassword = ref('')
const passwordConfirmation = ref('')
const emailPassword = ref('')
const newEmail = ref('')
const profileMessage = ref('')
const profileError = ref('')
const avatarMessage = ref('')
const avatarError = ref('')
const emailMessage = ref('')
const emailError = ref('')
const passwordError = ref('')
const profileBusy = ref(false)
const emailBusy = ref(false)
const passwordBusy = ref(false)
const avatarPreview = ref('')
const showEmailPassword = ref(false)
const showCurrentPassword = ref(false)
const showNewPassword = ref(false)
const showPasswordConfirmation = ref(false)
const displayedAvatar = computed(() => avatarPreview.value || store.currentUser?.avatar)

const failureMessage = (value: unknown) =>
  axios.isAxiosError<{ message?: string }>(value)
    ? value.response?.data.message || '操作失敗，請稍後再試'
    : '操作失敗，請稍後再試'

async function run(
  busy: Ref<boolean>,
  success: Ref<string>,
  failure: Ref<string>,
  operation: () => Promise<string | void>,
) {
  busy.value = true
  success.value = ''
  failure.value = ''
  try {
    success.value = (await operation()) || '設定已更新'
  } catch (value) {
    failure.value = failureMessage(value)
  } finally {
    busy.value = false
  }
}

function selectTab(tab: SettingsTab) {
  void router.replace({ query: tab === 'security' ? { tab: 'security' } : {} })
}

function saveProfile() {
  return run(profileBusy, profileMessage, profileError, async () => {
    await store.updateProfile({ displayName: displayName.value, bio: bio.value })
    return '個人資料已更新'
  })
}

async function savePassword() {
  passwordBusy.value = true
  passwordError.value = ''
  try {
    if (!store.accessToken) throw new Error('Unauthorized')
    await changePassword(
      {
        currentPassword: currentPassword.value,
        newPassword: newPassword.value,
        passwordConfirmation: passwordConfirmation.value,
      },
      store.accessToken,
    )
    await store.logout().catch(() => undefined)
    showPasswordChangeSuccess()
    await router.replace('/')
  } catch (value) {
    passwordError.value = failureMessage(value)
  } finally {
    passwordBusy.value = false
  }
}

function saveEmail() {
  return run(emailBusy, emailMessage, emailError, async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    return requestEmailChange(
      { currentPassword: emailPassword.value, newEmail: newEmail.value },
      store.accessToken,
    )
  })
}

function onAvatarSelected(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value)
  avatarPreview.value = URL.createObjectURL(file)
  return run(profileBusy, avatarMessage, avatarError, async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    try {
      store.setUser(await uploadAvatar(file, store.accessToken))
      URL.revokeObjectURL(avatarPreview.value)
      avatarPreview.value = ''
      return '頭像已更新'
    } catch (uploadError) {
      URL.revokeObjectURL(avatarPreview.value)
      avatarPreview.value = ''
      throw uploadError
    }
  })
}

onBeforeUnmount(() => {
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value)
})

function restoreAvatar() {
  return run(profileBusy, avatarMessage, avatarError, async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value)
    avatarPreview.value = ''
    store.setUser(await restoreDefaultAvatar(store.accessToken))
    return '已恢復預設頭像'
  })
}
</script>

<template>
  <MemberCenterLayout active="account-settings">
    <header>
      <p
        class="font-display-en text-xs font-semibold uppercase tracking-[0.16em] text-accent-caramel"
      >
        Account Settings
      </p>
      <h2 class="mt-1 text-3xl font-bold text-foreground">帳號設定</h2>
      <p class="mt-3 text-muted-foreground">管理個人資料與帳號安全設定。</p>
    </header>

    <div class="mt-7 flex gap-1 border-b border-border" role="tablist" aria-label="帳號設定分類">
      <button
        v-for="tab in [
          { id: 'profile', label: '基本資料' },
          { id: 'security', label: '帳號安全' },
        ] as const"
        :id="`settings-${tab.id}-tab`"
        :key="tab.id"
        type="button"
        role="tab"
        class="min-h-11 border-b-2 px-4 text-sm font-semibold transition"
        :class="
          activeTab === tab.id
            ? 'border-accent-caramel text-foreground'
            : 'border-transparent text-muted-foreground hover:text-foreground'
        "
        :aria-selected="activeTab === tab.id"
        :aria-controls="`settings-${tab.id}-panel`"
        @click="selectTab(tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <section
      v-if="activeTab === 'profile'"
      id="settings-profile-panel"
      role="tabpanel"
      aria-labelledby="settings-profile-tab"
      class="mt-6 rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <div class="max-w-[640px]" role="group" aria-label="個人資料與頭像">
        <div class="flex flex-wrap items-center gap-4">
          <UserAvatar
            v-if="store.currentUser"
            :user-id="store.currentUser._id"
            :account="store.currentUser.account"
            :avatar="displayedAvatar"
            size="large"
          />
          <label
            class="cursor-pointer rounded-md border border-border px-4 py-2 text-sm font-medium"
          >
            上傳圖片
            <input
              class="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              @change="onAvatarSelected"
            />
          </label>
          <Button
            variant="outline"
            :disabled="profileBusy || !store.currentUser?.avatar"
            @click="restoreAvatar"
          >
            恢復預設
          </Button>
        </div>
        <p v-if="avatarMessage" role="status" class="mt-3 text-sm text-emerald-400">
          {{ avatarMessage }}
        </p>
        <p v-if="avatarError" role="alert" class="mt-3 text-sm text-destructive">
          {{ avatarError }}
        </p>
        <form class="mt-6 grid gap-4" @submit.prevent="saveProfile">
          <label class="grid gap-2"
            >暱稱<Input v-model="displayName" maxlength="40" required
          /></label>
          <label class="grid gap-2"
            >個人簡介<textarea
              v-model="bio"
              rows="4"
              maxlength="160"
              class="flex min-h-24 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
            />
          </label>
          <Button class="w-fit" :disabled="profileBusy">儲存個人資料</Button>
          <p v-if="profileMessage" role="status" class="text-sm text-emerald-400">
            {{ profileMessage }}
          </p>
          <p v-if="profileError" role="alert" class="text-sm text-destructive">
            {{ profileError }}
          </p>
        </form>
      </div>
    </section>

    <section
      v-else
      id="settings-security-panel"
      role="tabpanel"
      aria-labelledby="settings-security-tab"
      class="mt-6 rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <div class="max-w-[640px]" role="group" aria-label="帳號安全設定">
        <div>
          <p class="text-sm font-semibold">帳號</p>
          <p
            data-testid="immutable-account"
            class="mt-2 break-all rounded-md border border-border bg-secondary px-3 py-3 font-medium"
          >
            {{ store.currentUser?.account }}
          </p>
          <p class="mt-2 text-sm text-muted-foreground">帳號建立後無法修改。</p>
        </div>

        <div class="mt-7 border-t border-border pt-7">
          <h4 class="text-lg font-semibold">變更電子郵件</h4>
          <p class="mt-2 text-sm text-muted-foreground">
            目前電子郵件：{{ store.currentUser?.email }}
          </p>
          <form class="mt-5 grid gap-4" @submit.prevent="saveEmail">
            <div class="relative">
              <Input
                v-model="emailPassword"
                :type="showEmailPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="目前密碼"
                class="pr-12"
                required
              /><Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2"
                :aria-label="showEmailPassword ? '隱藏密碼' : '顯示密碼'"
                @click="showEmailPassword = !showEmailPassword"
                ><EyeIcon v-if="showEmailPassword" /><EyeOffIcon v-else
              /></Button>
            </div>
            <Input
              v-model="newEmail"
              type="email"
              autocomplete="email"
              placeholder="新電子郵件"
              required
            />
            <Button class="w-fit" :disabled="emailBusy">寄送驗證信</Button>
            <p v-if="emailMessage" role="status" class="text-sm text-emerald-400">
              {{ emailMessage }}
            </p>
            <p v-if="emailError" role="alert" class="text-sm text-destructive">{{ emailError }}</p>
          </form>
        </div>

        <div class="mt-7 border-t border-border pt-7">
          <h4 class="text-lg font-semibold">變更密碼</h4>
          <form class="mt-5 grid gap-4" @submit.prevent="savePassword">
            <div class="relative">
              <Input
                v-model="currentPassword"
                :type="showCurrentPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="目前密碼"
                class="pr-12"
                required
              /><Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2"
                :aria-label="showCurrentPassword ? '隱藏密碼' : '顯示密碼'"
                @click="showCurrentPassword = !showCurrentPassword"
                ><EyeIcon v-if="showCurrentPassword" /><EyeOffIcon v-else
              /></Button>
            </div>
            <div class="relative">
              <Input
                v-model="newPassword"
                :type="showNewPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="新密碼（至少 8 個字元）"
                class="pr-12"
                minlength="8"
                required
              /><Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2"
                :aria-label="showNewPassword ? '隱藏密碼' : '顯示密碼'"
                @click="showNewPassword = !showNewPassword"
                ><EyeIcon v-if="showNewPassword" /><EyeOffIcon v-else
              /></Button>
            </div>
            <div class="relative">
              <Input
                v-model="passwordConfirmation"
                :type="showPasswordConfirmation ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="確認新密碼"
                class="pr-12"
                required
              /><Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2"
                :aria-label="showPasswordConfirmation ? '隱藏密碼' : '顯示密碼'"
                @click="showPasswordConfirmation = !showPasswordConfirmation"
                ><EyeIcon v-if="showPasswordConfirmation" /><EyeOffIcon v-else
              /></Button>
            </div>
            <Button class="w-fit" :disabled="passwordBusy">更新密碼</Button>
            <p v-if="passwordError" role="alert" class="text-sm text-destructive">
              {{ passwordError }}
            </p>
          </form>
        </div>
      </div>
    </section>
  </MemberCenterLayout>
</template>
