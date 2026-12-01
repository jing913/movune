<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{
  posterUrl?: string | null
  title: string
  alt: string
}>()

const caseObject = ref<HTMLElement | null>(null)
const posterFailed = ref(false)
let pointerBounds: DOMRect | null = null

const showPoster = computed(() => Boolean(props.posterUrl) && !posterFailed.value)

watch(
  () => props.posterUrl,
  () => {
    posterFailed.value = false
  },
)

function supportsTilt() {
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function resetTilt() {
  pointerBounds = null
  caseObject.value?.style.removeProperty('--case-rotate-x')
  caseObject.value?.style.removeProperty('--case-rotate-y')
  caseObject.value?.style.removeProperty('--case-highlight-x')
  caseObject.value?.style.removeProperty('--case-highlight-y')
}

function handlePointerEnter(event: PointerEvent) {
  if (!supportsTilt()) return
  pointerBounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
}

function handlePointerMove(event: PointerEvent) {
  if (!pointerBounds || !caseObject.value || !supportsTilt()) return

  const horizontal = Math.min(
    1,
    Math.max(-1, ((event.clientX - pointerBounds.left) / pointerBounds.width - 0.5) * 2),
  )
  const vertical = Math.min(
    1,
    Math.max(-1, ((event.clientY - pointerBounds.top) / pointerBounds.height - 0.5) * 2),
  )

  caseObject.value.style.setProperty('--case-rotate-x', `${(-vertical * 3).toFixed(2)}deg`)
  caseObject.value.style.setProperty('--case-rotate-y', `${(16 + horizontal * 3.5).toFixed(2)}deg`)
  caseObject.value.style.setProperty('--case-highlight-x', `${((horizontal + 1) / 2) * 100}%`)
  caseObject.value.style.setProperty('--case-highlight-y', `${((vertical + 1) / 2) * 100}%`)
}

onBeforeUnmount(resetTilt)
</script>

<template>
  <div
    class="collector-case"
    @pointerenter="handlePointerEnter"
    @pointermove="handlePointerMove"
    @pointerleave="resetTilt"
  >
    <div ref="caseObject" class="collector-case__object">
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
  --case-width: clamp(240px, 22vw, 300px);
  --case-depth: clamp(17px, 1.54vw, 21px);
  position: relative;
  width: min(100%, calc(var(--case-width) + var(--case-depth)));
  padding: 0.5rem calc(var(--case-depth) * 0.55) 1.5rem 0.25rem;
  perspective: 1100px;
  perspective-origin: 50% 46%;
}

.collector-case__object {
  --case-rotate-x: 0deg;
  --case-rotate-y: 16deg;
  --case-highlight-x: 32%;
  --case-highlight-y: 18%;
  position: relative;
  z-index: 1;
  width: var(--case-width);
  max-width: 100%;
  aspect-ratio: 2 / 3;
  transform: rotateX(var(--case-rotate-x)) rotateY(var(--case-rotate-y));
  transform-style: preserve-3d;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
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
    inset 0.18rem 0 0 color-mix(in srgb, black 16%, transparent);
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
  background: radial-gradient(
    circle at var(--case-highlight-x) var(--case-highlight-y),
    color-mix(in srgb, white 18%, transparent),
    transparent 34%
  );
  mix-blend-mode: screen;
  opacity: 0.28;
  transition: background-position 220ms ease;
}

.collector-case__spine {
  top: 0;
  left: 50%;
  display: grid;
  width: var(--case-depth);
  height: 100%;
  grid-template-rows: auto minmax(0, 1fr) auto;
  justify-items: center;
  gap: 0.6rem;
  overflow: hidden;
  margin-left: calc(var(--case-depth) / -2);
  padding: 0.65rem 0.2rem;
  background: linear-gradient(90deg, #100e0c, #211c17 52%, #15110e);
  color: var(--foreground);
  box-shadow: inset -1px 0 color-mix(in srgb, white 8%, transparent);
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
  right: 7%;
  bottom: 1rem;
  left: 5%;
  height: 0.85rem;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  filter: blur(9px);
  transform: translateY(-0.1rem) rotate(-1deg);
}

@media (max-width: 767px), (hover: none), (pointer: coarse) {
  .collector-case {
    --case-width: clamp(180px, 58vw, 240px);
    --case-depth: 14px;
    width: min(100%, var(--case-width));
    padding: 0 0 1.75rem;
    perspective: none;
  }

  .collector-case__object {
    transform: none;
    transition: none;
    will-change: auto;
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
}

@media (prefers-reduced-motion: reduce) {
  .collector-case__object,
  .collector-case__sheen {
    transition: none;
  }
}
</style>
