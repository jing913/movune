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
    assert.match(footer, /src="\/tmdb-logo\.svg"/)
    assert.match(navbar, /hover:text-white focus-visible:text-white/)
    assert.match(navbar, /hover:bg-foreground hover:text-background focus-visible:bg-foreground/)
  })

  it('keeps the collector case responsive, resilient, and non-interactive', async () => {
    const [detail, collector] = await Promise.all([
      source('../src/views/MovieDetailView.vue'),
      source('../src/components/movies/CollectorCase.vue'),
    ])

    assert.match(detail, /<CollectorCase/)
    assert.match(detail, /max-w-\[80rem\]/)
    assert.match(detail, /lg:gap-12 xl:gap-16/)
    assert.match(detail, /xl:text-\[2\.75rem\]/)
    assert.match(collector, /clamp\(240px, 22vw, 300px\)/)
    assert.match(collector, /clamp\(17px, 1\.54vw, 21px\)/)
    assert.match(collector, /clamp\(180px, 58vw, 240px\)/)
    assert.match(collector, /--case-rotate-y: 16deg/)
    assert.match(collector, /rotateY\(-90deg\) translateZ\(calc\(var\(--case-width\) \/ 2\)\)/)
    assert.match(collector, /prefers-reduced-motion: reduce/)
    assert.match(collector, /@error="posterFailed = true"/)
    assert.match(collector, /collector-case__spine-title/)
    assert.doesNotMatch(collector, /tabindex=|role="button"|@click=/)
  })
})
