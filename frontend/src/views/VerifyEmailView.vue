<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { verifyEmailChange } from '@/services/users'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const verificationToken = typeof route.query.token === 'string' ? route.query.token : ''
const status = ref('正在驗證電子郵件…')
const failed = ref(false)
const store = useUserStore()

onMounted(async () => {
  if (!verificationToken) {
    failed.value = true
    status.value = '驗證連結缺少必要資訊。'
    return
  }
  try {
    const query = { ...route.query }
    delete query.token
    await router.replace({ path: route.path, query, hash: route.hash })

    const result = await verifyEmailChange(verificationToken)
    if (store.isLoggedIn) await store.logout().catch(() => undefined)
    status.value = result
  } catch {
    failed.value = true
    status.value = '電子郵件驗證連結無效或已過期。'
  }
})
</script>

<template>
  <main class="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
    <div>
      <h1 class="text-3xl font-bold">電子郵件變更驗證</h1>
      <p class="mt-4" :class="failed ? 'text-destructive' : 'text-muted-foreground'">
        {{ status }}
      </p>
      <RouterLink class="mt-6 inline-block underline" to="/">返回首頁</RouterLink>
    </div>
  </main>
</template>
