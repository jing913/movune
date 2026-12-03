<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  posterUrl?: string | null
  title: string
  alt: string
}>()

const posterFailed = ref(false)

const showPoster = computed(() => Boolean(props.posterUrl) && !posterFailed.value)

watch(
  () => props.posterUrl,
  () => {
    posterFailed.value = false
  },
)
</script>

<template>
  <div class="collector-case">
    <div class="collector-case__object">
      <div class="collector-case__front">
        <img
          v-if="showPoster"
          :src="posterUrl ?? undefined"
          :alt="alt"
          class="collector-case__poster"
          @error="posterFailed = true"
        />
        <div
          v-else
          class="collector-case__fallback"
          role="img"
          :aria-label="`${title} 暫無電影海報`"
        >
          <span class="collector-case__fallback-mark" aria-hidden="true">M</span>
          <span>暫無海報</span>
        </div>
        <span class="collector-case__sheen" aria-hidden="true"></span>
      </div>

      <div class="collector-case__spine" aria-hidden="true">
        <span class="collector-case__spine-mark">M</span>
        <span class="collector-case__spine-title">{{ title }}</span>
        <span class="collector-case__spine-star">✦</span>
      </div>

      <div class="collector-case__top" aria-hidden="true"></div>
      <div class="collector-case__bottom" aria-hidden="true"></div>
      <div class="collector-case__back" aria-hidden="true"></div>
    </div>
    <span class="collector-case__shadow" aria-hidden="true"></span>
  </div>
</template>

<style scoped>
.collector-case {
  --case-width: 240px;
  --case-depth: calc(var(--case-width) * 0.12);
  position: relative;
  display: flex;
  width: min(100%, calc(var(--case-width) + var(--case-depth) + 1rem));
  justify-content: center;
  padding: 0.35rem 0 1rem;
  perspective: 900px;
  perspective-origin: 50% 45%;
}

.collector-case__object {
  position: relative;
  z-index: 1;
  width: var(--case-width);
  height: calc(var(--case-width) * 1.5);
  max-width: 100%;
  aspect-ratio: 2 / 3;
  transform: rotateY(18deg);
  transform-origin: center center;
  transform-style: preserve-3d;
}

.collector-case__front,
.collector-case__back,
.collector-case__spine,
.collector-case__top,
.collector-case__bottom {
  position: absolute;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  backface-visibility: hidden;
}

.collector-case__front,
.collector-case__back {
  inset: 0;
  overflow: hidden;
  border-radius: 0.25rem;
}

.collector-case__front {
  background: var(--surface-raised);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, white 8%, transparent),
    inset 0.16rem 0 0 color-mix(in srgb, black 18%, transparent);
  transform: translateZ(calc(var(--case-depth) / 2));
}

.collector-case__back {
  background: #15120f;
  transform: rotateY(180deg) translateZ(calc(var(--case-depth) / 2));
}

.collector-case__poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.collector-case__fallback {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  background:
    radial-gradient(
      circle at 50% 35%,
      color-mix(in srgb, var(--accent-caramel) 18%, transparent),
      transparent 42%
    ),
    linear-gradient(145deg, var(--surface-raised), var(--surface));
  color: var(--muted-foreground);
}

.collector-case__fallback-mark {
  font-family: var(--font-family-display-en);
  font-size: clamp(3rem, 7vw, 5rem);
  font-weight: 700;
  color: color-mix(in srgb, var(--accent-caramel) 42%, transparent);
}

.collector-case__sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    128deg,
    color-mix(in srgb, white 12%, transparent),
    transparent 30%,
    transparent 72%,
    color-mix(in srgb, white 5%, transparent)
  );
  mix-blend-mode: screen;
  opacity: 0.34;
}

.collector-case__spine {
  top: 0;
  left: 50%;
  display: grid;
  width: var(--case-depth);
  height: 100%;
  grid-template-rows: auto minmax(0, 1fr) auto;
  justify-items: center;
  gap: 0.45rem;
  overflow: hidden;
  margin-left: calc(var(--case-depth) / -2);
  padding: 0.55rem 0.2rem;
  background: linear-gradient(90deg, #0e0c0b, #2a231d 52%, #17130f);
  color: var(--foreground);
  box-shadow:
    inset 1px 0 color-mix(in srgb, white 7%, transparent),
    inset -1px 0 color-mix(in srgb, white 12%, transparent);
  transform: rotateY(-90deg) translateZ(calc(var(--case-width) / 2));
}

.collector-case__spine-mark,
.collector-case__spine-star {
  font-family: var(--font-family-display-en);
  font-size: clamp(0.6rem, 0.75vw, 0.75rem);
  font-weight: 700;
  color: var(--accent-caramel-light);
}

.collector-case__spine-title {
  min-height: 0;
  overflow: hidden;
  font-family: var(--font-family-ui-zh);
  font-size: clamp(0.52rem, 0.62vw, 0.68rem);
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
  writing-mode: vertical-rl;
}

.collector-case__top,
.collector-case__bottom {
  left: 0;
  top: 50%;
  width: 100%;
  height: var(--case-depth);
  margin-top: calc(var(--case-depth) / -2);
  background: linear-gradient(180deg, #241e19, #15120f);
}

.collector-case__top {
  transform: rotateX(90deg) translateZ(calc(var(--case-width) * 0.75));
}

.collector-case__bottom {
  transform: rotateX(-90deg) translateZ(calc(var(--case-width) * 0.75));
}

.collector-case__shadow {
  position: absolute;
  right: 11%;
  bottom: 0.65rem;
  left: 7%;
  height: 0.7rem;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  filter: blur(8px);
  transform: rotate(-1deg);
}

@media (max-width: 767px) {
  .collector-case {
    --case-width: clamp(160px, 50vw, 200px);
    --case-depth: 0px;
    width: min(100%, var(--case-width));
    padding: 0;
    perspective: none;
  }

  .collector-case__object {
    transform: none;
  }

  .collector-case__front {
    transform: none;
  }

  .collector-case__spine,
  .collector-case__top,
  .collector-case__bottom,
  .collector-case__back {
    display: none;
  }

  .collector-case__sheen {
    background: linear-gradient(
      125deg,
      color-mix(in srgb, white 10%, transparent),
      transparent 32%
    );
  }

  .collector-case__shadow {
    display: none;
  }
}
</style>
