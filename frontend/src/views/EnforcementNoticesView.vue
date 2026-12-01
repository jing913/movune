<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getMyEnforcementNotices, type MemberEnforcementNotice } from '@/services/users'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const notices = ref<MemberEnforcementNotice[]>([])
const loading = ref(true)
const failed = ref(false)

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('zh-TW', { dateStyle: 'long', timeStyle: 'short' }).format(
    new Date(value),
  )

onMounted(async () => {
  try {
    if (!userStore.accessToken) throw new Error('Authentication is required')
    notices.value = await getMyEnforcementNotices(userStore.accessToken)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="page-shell pb-10 pt-8 sm:pt-10">
    <header class="mb-5 lg:hidden">
      <p
        class="font-display-en text-xs font-semibold uppercase tracking-[0.18em] text-accent-caramel"
      >
        Member Center
      </p>
      <h1 class="mt-1 text-3xl font-bold tracking-tight">會員中心</h1>
    </header>

    <nav
      class="mb-6 max-w-full overflow-x-auto border-b border-border lg:hidden"
      aria-label="會員中心導覽"
    >
      <div class="flex min-w-max gap-2 px-1">
        <RouterLink
          to="/movie-space"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >個人資料</RouterLink
        >
        <RouterLink
          to="/movie-space?view=favorites"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >我的收藏</RouterLink
        >
        <RouterLink
          to="/movie-space?view=collections"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >收藏清單</RouterLink
        >
        <RouterLink
          to="/movie-space?view=following"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >我的關注</RouterLink
        >
        <RouterLink
          to="/movie-space?view=followers"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >我的粉絲</RouterLink
        >
        <RouterLink
          to="/movie-space?view=messaging-privacy"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >訊息與互動</RouterLink
        >
        <RouterLink
          to="/movie-space?view=blocked-members"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >已封鎖的會員</RouterLink
        >
        <RouterLink
          to="/account-settings"
          class="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground"
          >帳號設定</RouterLink
        >
        <span
          class="flex min-h-11 items-center border-b-2 border-accent-caramel px-3 text-sm font-semibold text-foreground"
          aria-current="page"
          >違規紀錄</span
        >
      </div>
    </nav>

    <div class="grid min-w-0 gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside
        class="hidden self-start rounded-lg border border-border bg-card p-5 shadow-[0_12px_36px_rgba(72,17,34,0.05)] lg:block"
      >
        <p
          class="font-display-en text-xs font-semibold uppercase tracking-[0.14em] text-accent-caramel"
        >
          Member Center
        </p>
        <h1 class="mt-1 text-lg font-bold">會員中心</h1>
        <nav class="mt-5 grid gap-1 border-t border-border pt-4" aria-label="會員中心導覽">
          <RouterLink
            to="/movie-space"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >個人資料</RouterLink
          >
          <RouterLink
            to="/movie-space?view=favorites"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >我的收藏</RouterLink
          >
          <RouterLink
            to="/movie-space?view=collections"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >收藏清單</RouterLink
          >
          <RouterLink
            to="/movie-space?view=following"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >我的關注</RouterLink
          >
          <RouterLink
            to="/movie-space?view=followers"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >我的粉絲</RouterLink
          >
          <RouterLink
            to="/movie-space?view=messaging-privacy"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >訊息與互動</RouterLink
          >
          <RouterLink
            to="/movie-space?view=blocked-members"
            class="flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >已封鎖的會員</RouterLink
          >
          <RouterLink
            to="/account-settings"
            class="mt-4 flex min-h-11 items-center rounded-md border-l-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >帳號設定</RouterLink
          >
          <span
            class="flex min-h-11 items-center rounded-md border-l-2 border-accent-caramel bg-accent-caramel-soft px-3 text-sm font-semibold text-foreground"
            aria-current="page"
            >違規紀錄</span
          >
        </nav>
      </aside>

      <main class="min-w-0" aria-labelledby="notices-title">
        <header>
          <p
            class="font-display-en text-xs font-semibold uppercase tracking-[0.16em] text-accent-caramel"
          >
            Account Governance
          </p>
          <h2 id="notices-title" class="mt-1 text-3xl font-bold text-foreground">違規紀錄</h2>
          <p class="mt-3 text-muted-foreground">
            正式警告是治理紀錄，不會暫停或限制你的日常帳戶功能。
          </p>
        </header>

        <p v-if="loading" class="mt-8 text-muted-foreground" role="status">正在載入治理紀錄…</p>
        <p
          v-else-if="failed"
          class="mt-8 rounded-lg border border-destructive/40 p-4 text-destructive"
          role="alert"
        >
          暫時無法載入治理紀錄，請稍後再試。
        </p>
        <p
          v-else-if="notices.length === 0"
          class="mt-8 rounded-lg border border-border p-5 text-muted-foreground"
        >
          目前沒有違規紀錄。
        </p>
        <ol v-else class="mt-8 space-y-4">
          <li
            v-for="notice in notices"
            :key="notice.id"
            class="rounded-xl border border-border bg-surface-raised p-5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-semibold text-foreground">正式警告</h2>
                <span
                  v-if="notice.status !== 'recorded'"
                  class="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                >
                  已撤銷
                </span>
              </div>
              <time :datetime="notice.recordedAt" class="text-sm text-muted-foreground">
                {{ formatTime(notice.recordedAt) }}
              </time>
            </div>
            <p class="mt-4 whitespace-pre-wrap text-foreground">{{ notice.reason }}</p>
            <div
              v-if="notice.status !== 'recorded' && notice.reversedAt"
              class="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
            >
              <p class="font-semibold">此正式警告已撤銷</p>
              <p class="mt-1 text-sm">
                撤銷時間：<time :datetime="notice.reversedAt">{{
                  formatTime(notice.reversedAt)
                }}</time>
              </p>
              <p class="mt-2 whitespace-pre-wrap">
                {{
                  notice.status === 'reversed' && notice.reversalReason
                    ? notice.reversalReason
                    : '此正式警告已由管理員撤銷。'
                }}
              </p>
            </div>
            <p class="mt-4 text-sm text-muted-foreground">
              治理依據：{{ notice.guideline.title }}・{{ notice.guideline.ruleId }}（版本
              {{ notice.guideline.version }}）
            </p>
          </li>
        </ol>
      </main>
    </div>
  </div>
</template>
