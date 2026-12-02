<template>
  <footer class="mt-16 border-t border-border bg-surface/70" aria-label="電影資料來源">
    <div class="page-shell flex flex-col items-center py-7 text-center">
      <div
        class="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 text-sm text-foreground"
      >
        <span>Movie data provided by</span>
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noreferrer"
          aria-label="前往 The Movie Database"
        >
          <img src="/tmdb-logo.svg" alt="TMDB" class="h-auto w-16 max-w-full" />
        </a>
      </div>
      <p class="mt-2.5 max-w-xl text-[13px] leading-5 text-muted-foreground">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
      <RouterLink
        to="/privacy-policy"
        class="mt-2.5 rounded-sm text-[13px] leading-5 text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      >
        Privacy Policy
      </RouterLink>
    </div>
  </footer>
</template>
