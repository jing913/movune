import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

describe('WP-12-05 UI consistency and collector case', () => {
  it('keeps CTA icons visible without hover geometry changes', async () => {
    const [home, encounter] = await Promise.all([
      source('../src/views/HomeView.vue'),
      source('../src/views/EncounterView.vue'),
    ])

    assert.match(home, /\.home-hero-cta__arrow[\s\S]*opacity: 1;[\s\S]*transform: none;/)
    assert.doesNotMatch(home, /home-hero-cta:hover \.home-hero-cta__arrow/)
    assert.match(encounter, /開始探索[\s\S]*<ArrowRight/)
    assert.match(encounter, /<Sparkles[\s\S]*立即揭曉/)
    assert.match(encounter, /查看主頁[\s\S]*<ArrowRight/)
  })

  it('uses the exact TMDB notice and preserves accessible nav focus styling', async () => {
    const [footer, navbar] = await Promise.all([
      source('../src/components/AppFooter.vue'),
      source('../src/components/AppNavbar.vue'),
    ])

    assert.match(
      footer,
      /This product uses the TMDB API but is not endorsed or certified by TMDB\./,
    )
    assert.match(footer, /Movie data provided by/)
    assert.match(footer, /src="\/tmdb-logo\.svg"/)
    assert.doesNotMatch(footer, /Movies move\. Stories connect\.|>Movune</)
    assert.match(navbar, /hover:text-white focus-visible:text-white/)
    assert.match(navbar, /hover:bg-foreground hover:text-background focus-visible:bg-foreground/)
  })

  it('keeps the collector case responsive, resilient, and non-interactive', async () => {
    const [detail, collector] = await Promise.all([
      source('../src/views/MovieDetailView.vue'),
      source('../src/components/movies/CollectorCase.vue'),
    ])

    assert.match(detail, /<CollectorCase/)
    assert.match(detail, /max-w-\[70rem\]/)
    assert.match(detail, /lg:grid-cols-\[15rem_minmax\(0,1fr\)\] lg:gap-12/)
    assert.match(detail, /sm:text-4xl/)
    assert.doesNotMatch(detail, /xl:text-\[2\.75rem\]/)
    assert.match(detail, /max-w-\[40rem\] text-base leading-\[1\.8\]/)
    assert.match(collector, /--case-width: 240px/)
    assert.match(collector, /height: calc\(var\(--case-width\) \* 1\.5\)/)
    assert.match(collector, /calc\(var\(--case-width\) \* 0\.12\)/)
    assert.match(collector, /clamp\(160px, 50vw, 200px\)/)
    assert.match(collector, /transform: rotateY\(18deg\)/)
    assert.match(collector, /rotateY\(-90deg\) translateZ\(calc\(var\(--case-width\) \/ 2\)\)/)
    assert.match(collector, /@error="posterFailed = true"/)
    assert.match(collector, /collector-case__spine-title/)
    assert.doesNotMatch(
      collector,
      /tabindex=|role="button"|@click=|@pointer|PointerEvent|matchMedia|requestAnimationFrame|transition:/,
    )
  })

  it('contains movie-card screen-reader text within each horizontal card', async () => {
    const card = await source('../src/components/MovieCard.vue')
    assert.match(
      card,
      /class="relative mt-3 flex items-center gap-1\.5[^"]*"[\s\S]*<span class="sr-only">，滿分 10 分<\/span>/,
    )
    assert.doesNotMatch(card, /<span class="sr-only"[^>]*style=/)
  })
})
