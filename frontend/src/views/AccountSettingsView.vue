<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import axios from 'axios'
import { useUserStore } from '@/stores/user'
import {
  changePassword,
  requestEmailChange,
  restoreDefaultAvatar,
  uploadAvatar,
} from '@/services/users'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import UserAvatar from '@/components/user/UserAvatar.vue'

const store = useUserStore()
const displayName = ref(store.currentUser?.displayName ?? '')
const bio = ref(store.currentUser?.bio ?? '')
const currentPassword = ref('')
const newPassword = ref('')
const passwordConfirmation = ref('')
const emailPassword = ref('')
const newEmail = ref('')
const message = ref('')
const error = ref('')
const busy = ref(false)
const avatarPreview = ref('')
const displayedAvatar = computed(() => avatarPreview.value || store.currentUser?.avatar)

const failureMessage = (value: unknown) =>
  axios.isAxiosError<{ message?: string }>(value)
    ? value.response?.data.message || '操作失敗，請稍後再試'
    : '操作失敗，請稍後再試'

async function run(operation: () => Promise<string | void>) {
  busy.value = true
  message.value = ''
  error.value = ''
  try {
    message.value = (await operation()) || '設定已更新'
  } catch (value) {
    error.value = failureMessage(value)
  } finally {
    busy.value = false
  }
}

function saveProfile() {
  return run(async () => {
    await store.updateProfile({ displayName: displayName.value, bio: bio.value })
    return '個人資料已更新'
  })
}

function savePassword() {
  return run(async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    const result = await changePassword(
      {
        currentPassword: currentPassword.value,
        newPassword: newPassword.value,
        passwordConfirmation: passwordConfirmation.value,
      },
      store.accessToken,
    )
    await store.logout()
    return result
  })
}

function saveEmail() {
  return run(async () => {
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
  return run(async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    try {
      store.setUser(await uploadAvatar(file, store.accessToken))
      URL.revokeObjectURL(avatarPreview.value)
      avatarPreview.value = ''
      return '頭像已更新'
    } catch (error) {
      URL.revokeObjectURL(avatarPreview.value)
      avatarPreview.value = ''
      throw error
    }
  })
}

onBeforeUnmount(() => {
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value)
})

function restoreAvatar() {
  return run(async () => {
    if (!store.accessToken) throw new Error('Unauthorized')
    if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value)
    avatarPreview.value = ''
    store.setUser(await restoreDefaultAvatar(store.accessToken))
    return '已恢復預設頭像'
  })
}
</script>

<template>
  <main class="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6">
    <header>
      <p class="text-sm font-semibold text-muted-foreground">會員帳號</p>
      <h1 class="mt-1 text-3xl font-bold">帳號設定</h1>
      <p class="mt-2 text-muted-foreground">管理顯示資料、登入密碼、電子郵件與個人頭像。</p>
    </header>

    <p v-if="message" role="status" class="rounded-md bg-emerald-950/30 p-3 text-emerald-300">
      {{ message }}
    </p>
    <p v-if="error" role="alert" class="rounded-md bg-red-950/30 p-3 text-red-300">{{ error }}</p>

    <section class="rounded-xl border border-border bg-surface p-6">
      <h2 class="text-xl font-semibold">個人資料與頭像</h2>
      <div class="mt-5 flex flex-wrap items-center gap-4">
        <UserAvatar
          v-if="store.currentUser"
          :user-id="store.currentUser._id"
          :account="store.currentUser.account"
          :avatar="displayedAvatar"
          size="large"
        />
        <label class="cursor-pointer rounded-md border border-border px-4 py-2 text-sm font-medium">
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
          :disabled="busy || !store.currentUser?.avatar"
          @click="restoreAvatar"
          >恢復預設</Button
        >
      </div>
      <form class="mt-6 grid gap-4" @submit.prevent="saveProfile">
        <label class="grid gap-2"
          >暱稱<Input v-model="displayName" maxlength="40" required
        /></label>
        <label class="grid gap-2">個人簡介<Input v-model="bio" maxlength="160" /></label>
        <Button class="w-fit" :disabled="busy">儲存個人資料</Button>
      </form>
    </section>

    <section class="rounded-xl border border-border bg-surface p-6">
      <h2 class="text-xl font-semibold">變更密碼</h2>
      <form class="mt-5 grid gap-4" @submit.prevent="savePassword">
        <Input
          v-model="currentPassword"
          type="password"
          autocomplete="current-password"
          placeholder="目前密碼"
          required
        />
        <Input
          v-model="newPassword"
          type="password"
          autocomplete="new-password"
          placeholder="新密碼（至少 8 個字元）"
          minlength="8"
          required
        />
        <Input
          v-model="passwordConfirmation"
          type="password"
          autocomplete="new-password"
          placeholder="確認新密碼"
          required
        />
        <Button class="w-fit" :disabled="busy">更新密碼</Button>
      </form>
    </section>

    <section class="rounded-xl border border-border bg-surface p-6">
      <h2 class="text-xl font-semibold">帳號與安全</h2>
      <label class="mt-5 grid gap-2"
        >帳號<Input :model-value="store.currentUser?.account" readonly
      /></label>
      <p class="mt-2 text-sm text-muted-foreground">帳號建立後無法修改。</p>
      <h3 class="mt-8 text-lg font-semibold">變更電子郵件</h3>
      <p class="mt-2 text-sm text-muted-foreground">目前電子郵件：{{ store.currentUser?.email }}</p>
      <form class="mt-5 grid gap-4" @submit.prevent="saveEmail">
        <Input
          v-model="emailPassword"
          type="password"
          autocomplete="current-password"
          placeholder="目前密碼"
          required
        />
        <Input
          v-model="newEmail"
          type="email"
          autocomplete="email"
          placeholder="新電子郵件"
          required
        />
        <Button class="w-fit" :disabled="busy">寄送驗證信</Button>
      </form>
    </section>
  </main>
</template>
