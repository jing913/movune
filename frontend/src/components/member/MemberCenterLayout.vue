<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useUserStore } from '@/stores/user'

const props = defineProps<{ active: string }>()
const userStore = useUserStore()
const mobileNavigation = ref<HTMLElement | null>(null)
const displayName = computed(
  () => userStore.currentUser?.displayName || userStore.currentUser?.account || '會員中心',
)

type NavigationItem = { id: string; label: string; to: string }
type NavigationGroup = { label: string; items: NavigationItem[] }

const groups: NavigationGroup[] = [
  {
    label: '',
    items: [{ id: 'profile', label: '個人資料', to: '/movie-space' }],
  },
  {
    label: '我的電影空間',
    items: [
      { id: 'favorites', label: '我的收藏', to: '/movie-space?view=favorites' },
      { id: 'collections', label: '收藏清單', to: '/movie-space?view=collections' },
    ],
  },
  {
    label: '社交',
    items: [
      { id: 'following', label: '我的關注', to: '/movie-space?view=following' },
      { id: 'followers', label: '我的粉絲', to: '/movie-space?view=followers' },
    ],
  },
  {
    label: '隱私與安全',
    items: [
      { id: 'messaging-privacy', label: '訊息互動', to: '/movie-space?view=messaging-privacy' },
      { id: 'blocked-members', label: '已封鎖的會員', to: '/movie-space?view=blocked-members' },
    ],
  },
  {
    label: '帳號管理',
    items: [
      { id: 'account-settings', label: '帳號設定', to: '/account-settings' },
      { id: 'violations', label: '違規紀錄', to: '/account/violations' },
    ],
  },
]

const items = groups.flatMap((group) => group.items)

async function revealActiveMobileItem() {
  await nextTick()
  mobileNavigation.value
    ?.querySelector<HTMLElement>('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'center' })
}

onMounted(revealActiveMobileItem)
watch(() => props.active, revealActiveMobileItem)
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
      ref="mobileNavigation"
      class="mb-6 max-w-full overflow-x-auto border-b border-border lg:hidden"
      aria-label="會員中心導覽"
    >
      <div class="flex min-w-max gap-2 px-1">
        <RouterLink
          v-for="item in items"
          :key="item.id"
          :to="item.to"
          class="flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold transition"
          :class="
            active === item.id
              ? 'border-accent-caramel text-foreground'
              : 'border-transparent text-muted-foreground'
          "
          :aria-current="active === item.id ? 'page' : undefined"
        >
          {{ item.label }}
        </RouterLink>
      </div>
    </nav>

    <div class="grid min-w-0 gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside
        class="hidden self-start rounded-lg border border-border bg-card p-5 shadow-[0_12px_36px_rgba(72,17,34,0.05)] lg:block"
      >
        <div class="flex items-center gap-3">
          <UserAvatar
            v-if="userStore.currentUser"
            :account="userStore.currentUser.account"
            :user-id="userStore.currentUser._id"
            :avatar="userStore.currentUser.avatar"
          />
          <div class="min-w-0">
            <p
              class="font-display-en text-xs font-semibold uppercase tracking-[0.14em] text-accent-caramel"
            >
              Member Center
            </p>
            <h1 class="truncate text-lg font-bold">{{ displayName }}</h1>
          </div>
        </div>

        <nav class="mt-5 border-t border-border pt-4" aria-label="會員中心導覽">
          <div
            v-for="(group, index) in groups"
            :key="group.label || 'profile'"
            :class="index ? 'mt-5' : ''"
          >
            <p
              v-if="group.label"
              class="px-3 text-[0.68rem] font-bold tracking-[0.14em] text-accent-caramel/85"
            >
              {{ group.label }}
            </p>
            <div :class="group.label ? 'mt-2 grid gap-1' : 'grid gap-1'">
              <RouterLink
                v-for="item in group.items"
                :key="item.id"
                :to="item.to"
                class="flex min-h-11 w-full items-center rounded-md border-l-2 pr-3 text-left text-sm font-semibold transition"
                :class="[
                  group.label ? 'pl-7' : 'pl-3',
                  active === item.id
                    ? 'border-accent-caramel bg-accent-caramel-soft text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground',
                ]"
                :aria-current="active === item.id ? 'page' : undefined"
              >
                {{ item.label }}
              </RouterLink>
            </div>
          </div>
        </nav>
      </aside>

      <main class="min-w-0">
        <slot />
      </main>
    </div>
  </div>
</template>
