---
name: check
description: Run the same checks as CI for the parts of Traena that changed. Use before saying a change is done, before a commit or pull request, or when asked whether CI will pass.
---

Find what changed with `git status --short` and `git diff --name-only origin/main...HEAD`, then run the matching parts.
`.github/workflows/ci.yml` is the source of truth. If it differs from this list, follow it and fix this list.

**`apps/api` changed**, in `apps/api`:

1. `dotnet format --verify-no-changes`. If it fails, run `dotnet format`.
2. `dotnet build -c Release`
3. `dotnet run --project tests/Traena.Api.Tests --no-build -c Release`

**`apps/mobile` or `apps/api/openapi.json` changed**, in `apps/mobile`:

1. `npm run generate-api`, then `git diff --exit-code src/api/schema.d.ts`. A difference means the types were out of
   date: keep the new file.
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`

**A screen, login, sync or an endpoint the app uses changed:** also run `npm run e2e` in `apps/mobile`. It needs
`docker compose up -d --wait` at the root first.

While fixing a failure, rerun only what failed. Finish with one line per check: passed, failed or not run, and why. Never
skip or loosen a test to make it pass.
