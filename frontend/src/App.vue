<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import DefaultLayout from './layouts/DefaultLayout.vue'
import { useUserStore } from './stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const usesAdminLayout = computed(() => route.meta.layout === 'admin')
const isStandalonePublicPage = computed(() => route.name === 'privacy-policy')
const startupMessage = computed(() =>
  userStore.authInitializationError === 'timeout'
    ? '連線等待逾時，請再試一次。'
    : '目前無法連線至 Movune，請稍後再試。',
)

async function retryStartup() {
  await userStore.retryAuthRestore()
  if (userStore.authInitializationStatus === 'error') return

  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null
  if (redirect && userStore.authInitializationStatus === 'authenticated') {
    await router.replace(redirect)
  } else if (redirect) {
    await router.replace({ path: '/', query: { login: 'required', redirect } })
  }
}
</script>

<template>
  <DefaultLayout v-if="isStandalonePublicPage" />

  <main
    v-else-if="userStore.authInitializationStatus === 'loading'"
    class="startup-shell"
    aria-live="polite"
    aria-busy="true"
  >
    <div class="startup-shell__content" role="status">
      <span class="startup-shell__mark" aria-hidden="true">M</span>
      <p class="startup-shell__brand">Movune</p>
      <span class="startup-shell__spinner" aria-hidden="true"></span>
      <p class="startup-shell__message">正在準備你的電影世界…</p>
    </div>
  </main>

  <main
    v-else-if="userStore.authInitializationStatus === 'error'"
    class="startup-shell"
    aria-labelledby="startup-error-heading"
  >
    <div class="startup-shell__content">
      <span class="startup-shell__mark" aria-hidden="true">M</span>
      <p class="startup-shell__brand">Movune</p>
      <h1 id="startup-error-heading" class="startup-shell__heading">啟動遇到問題</h1>
      <p class="startup-shell__message">{{ startupMessage }}</p>
      <button
        type="button"
        class="startup-shell__retry"
        :disabled="userStore.isAuthLoading"
        @click="retryStartup"
      >
        再試一次
      </button>
    </div>
  </main>

  <RouterView v-else-if="usesAdminLayout" />
  <DefaultLayout v-else />
</template>

<style scoped>
.startup-shell {
  display: grid;
  min-height: 100svh;
  place-items: center;
  padding: 2rem;
  background: var(--background);
  color: var(--foreground);
}

.startup-shell__content {
  display: flex;
  max-width: 28rem;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.startup-shell__mark {
  display: grid;
  width: 3rem;
  height: 3rem;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--surface);
  color: var(--accent-caramel);
  font-family: var(--font-family-display-en);
  font-size: 1.75rem;
  font-weight: 700;
}

.startup-shell__brand {
  margin-top: 0.75rem;
  font-family: var(--font-family-display-en);
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.startup-shell__spinner {
  width: 1.5rem;
  height: 1.5rem;
  margin-top: 1.5rem;
  border: 2px solid var(--border);
  border-top-color: var(--accent-caramel);
  border-radius: 9999px;
  animation: startup-spin 800ms linear infinite;
}

.startup-shell__heading {
  margin-top: 1.5rem;
  font-size: 1.25rem;
  font-weight: 700;
}

.startup-shell__message {
  margin-top: 0.75rem;
  color: var(--muted-foreground);
  line-height: 1.7;
}

.startup-shell__retry {
  min-height: 2.75rem;
  margin-top: 1.5rem;
  border-radius: 0.375rem;
  background: var(--primary-cta);
  padding: 0.625rem 1.25rem;
  color: var(--primary-foreground);
  font-weight: 600;
}

.startup-shell__retry:hover {
  background: var(--primary-cta-hover);
}

.startup-shell__retry:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 3px;
}

.startup-shell__retry:disabled {
  cursor: wait;
  opacity: 0.6;
}

@keyframes startup-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .startup-shell__spinner {
    animation: none;
    border-top-color: var(--border);
    background: var(--accent-caramel);
    opacity: 0.75;
  }
}
</style>
