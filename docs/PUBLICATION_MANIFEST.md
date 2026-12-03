# Publication manifest

This document records the reviewable source boundary for the Movune public portfolio repository. It is an audit record, not a product roadmap or deployment runbook.

## Source boundary

- Canonical private Phase 12 candidate: `63fbe3f5aea29c461054873446247a3f7029a7d2`
- Public baseline used to prepare the consolidated security candidate: `79a33c691238a603631b6872be37f4ad3c4d21a2`
- Combined REV-02 release baseline: `579be67aa7dab091ce68168026c886a7a1709b5a`
- Candidate status at preparation: consolidated frontend and backend security publication; coordinated Production deployment remains pending

Application files are selected by the generated bounded publication manifest. It preserves public-specific content, includes accepted REV-02 and required Item 4 dependency paths, and records every selective adaptation. The unrelated dirty public worktree and private untracked operational `scripts/` are not used.

## Publication scope

Included:

- reproducible Vue frontend source and configuration;
- Express backend source and configuration;
- curated policy, regression, API, and persistence tests;
- validation-only CI and a manual-only GitHub Pages Production release workflow;
- safe environment examples containing names and local/placeholding values only;
- reviewer-facing portfolio and architecture documentation;
- the approved homepage atmosphere asset described below.
- the code-authored Movune favicon used by the Phase 12 startup shell.

Intentionally excluded:

- private implementation specifications, research, internal reviews, and working instructions;
- milestone-labelled and formula-focused internal tests not needed for the public suite;
- backend deployment workflows, deploy hooks, and operational secrets;
- compiled frontend/backend output, generated source maps, dependency directories, coverage, logs, and reports;
- uncommitted or later development work;
- unverified optional visual assets and unpublished screenshots.
- the loopback-only synthetic preview runtime, its fixtures and credentials;
- private operator-acceptance tests and internal acceptance artifacts.

The consolidated security publication changes only the allowlisted security-link frontend files, the Brevo recipient tracking-consent payload, their curated regression tests, and this manifest. It preserves all unrelated frontend and backend content.

## Included asset provenance

`frontend/src/assets/home-hero-atmosphere.png` is included as a project-owner-generated asset. The owner states that they personally requested and generated the image with OpenAI ChatGPT and used that output as Movune's homepage atmosphere artwork.

A visual sanity review found no recognizable copyrighted characters, movie frames or posters, studio logos, focal trademarks, signatures, watermarks, or other clearly attributable third-party artwork. This record explains the inclusion of this specific asset; it is not a general statement about all generated media.

Google Fonts remain external references and are not vendored into the repository.

## Excluded visual assets

The following source-snapshot assets remain excluded because redistribution provenance was not established and they are unnecessary for a reproducible build:

- `frontend/src/assets/hero.png`
- `frontend/src/assets/vite.svg`
- `frontend/src/assets/vue.svg`
- `frontend/public/icons.svg`

## Publication remediations

- Request logging retains the HTTP method and path while removing query-string values.
- The backend default test command contains selected suites that do not require an external database.
- MongoDB-dependent API and persistence suites are isolated behind `npm run test:integration`.
- Environment examples contain safe local values and explicit placeholders only.
- Generated source maps and build output are ignored and absent from the committed tree.
- Internal milestone terminology was removed from selected public test descriptions without changing tested behavior.

## Environment and secret boundary

The browser receives only `VITE_API_BASE_URL`; variables beginning with `VITE_` are public build-time configuration and must not contain secrets.

Database credentials, JWT signing material, the TMDB token, the Brevo API key, and Cloudinary credentials remain server-side environment values. Real `.env` files are excluded. Public examples contain placeholders only and must never contain Production or private values.

The prepared Pages workflow obtains the public Production API origin from the non-secret repository variable `VITE_API_BASE_URL`. That remote variable is not configured during candidate preparation, so the workflow fails closed until a later authorized checkpoint supplies it. No backend secret, Render hook, or server credential is referenced by the workflows.

## Prepared release boundary

- `.github/workflows/ci.yml` validates pull requests and manual runs only; it has no deployment job or deployment permission.
- `.github/workflows/deploy-production.yml` has only a manual `workflow_dispatch` trigger, accepts no arbitrary ref input, requires `main`, and records the exact dispatched commit used for the build.
- The Pages artifact is produced from `frontend/dist`; the existing frontend post-build step creates the SPA `404.html` fallback.
- GitHub Pages remote source was directly read back as **GitHub Actions** on 2026-11-25. The last observed Pages deployment used `Deploy Movune Production` at public commit `c2979fdbb3f4c2bdd8376ed789129532cac318bd`.
- The checked-in `.github/workflows/deploy-production.yml` uses `workflow_dispatch`; an ordinary push does not invoke that Pages workflow. A later authorized release must dispatch it separately from the exact approved public commit.
- Render deployment remains outside this frontend release boundary.

## Prepared Render release boundary

- The current Production service is already bound to public `jing913/movune` on `main`, rooted at `backend`.
- Render Auto Deploy is currently off and must remain off. Neither an ordinary private-source push nor an ordinary public-source push is release authorization.
- No Render API key, deploy hook, or GitHub Actions backend deployment job is included in this candidate.
- Batch 3 does not change the repository binding. The backend release uses Render Dashboard's **Deploy a specific commit** control and records the public SHA and Render deployment metadata.
- The existing Production environment was compared by variable name only. No Production value, hook URL, or credential was copied into this repository.
- The backend explicitly uses Mongoose `autoIndex: false` and `autoCreate: false`; deployment commands do not run migrations. Accepted Batch 2 migration and reconciliation evidence closes the current REV-02 database/index work while preserving its documented readback limitations. Batch 3 preparation does not connect to or mutate Production.
- The full future procedure and rollback limitations are recorded in [Release runbook](RELEASE_RUNBOOK.md). It is prepared documentation only and has not been activated.

## Documentation boundary

Public documentation is deliberately small:

- `README.md` is the portfolio entry point;
- `docs/ARCHITECTURE.md` explains the source candidate's technical boundaries;
- this manifest records provenance and exclusions;
- `docs/RELEASE_RUNBOOK.md` records the prepared, controlled Production release procedure;
- `CONTRIBUTING.md` records maintenance and validation conventions.

No private documentation library is mirrored into the public repository.

## Portfolio usage status

Movune is published for educational, portfolio, review, and demonstration purposes. No root `LICENSE` is included, the packages are marked private where appropriate, and no repository-wide open-source license or general reuse grant is made by public visibility alone.
