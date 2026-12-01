<template>
  <footer class="mt-16 border-t border-border bg-surface/70" aria-label="網站資訊">
    <div class="page-shell grid gap-6 py-7 text-center sm:grid-cols-[auto_1fr] sm:text-left">
      <div>
        <p class="font-display-en text-lg font-semibold text-foreground">Movune</p>
        <p class="mt-1 text-sm text-muted-foreground">Movies move. Stories connect.</p>
      </div>

      <div class="flex flex-col items-center gap-3 sm:items-end">
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noreferrer"
          aria-label="前往 The Movie Database"
        >
          <img src="/tmdb-logo.svg" alt="TMDB" class="h-auto w-16" />
        </a>
        <p class="max-w-xl text-xs leading-5 text-muted-foreground">
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </div>
    </div>
  </footer>
</template>
