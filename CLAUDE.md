# Traena

A training log for phones. `apps/api` is a .NET 10 minimal API with Dapper and PostgreSQL. `apps/mobile` is an Expo /
React Native app. Each has its own `CLAUDE.md`. Setup, deployment and the full test guide are in `README.md`.

## Rules that span both apps

- **The API contract is generated, in one direction:** C# code → `apps/api/openapi.json` →
  `apps/mobile/src/api/schema.d.ts`. Never edit those two files by hand. Use the `change-api` skill.
- **A workout is a plan, a session is one time it was done.** Editing a plan must never change history.
- **Sessions work offline.** The phone picks the session's id and `PUT` replaces it, so a retry never duplicates.
- **Weights are kilograms and times are UTC,** in the database, the API and the app's state.
- **No secrets in the repo.** Everything named `EXPO_PUBLIC_` is readable in the built app.

## Working here

- Fix a bug by first writing the test that shows it. Add a test where a mistake would hurt: an API test for data or
  access, a logic test for calculations, an end-to-end test only for something people do often.
- Before you say a change is done, run the `check` skill and report anything you could not run.
- Keep code small and direct. Comments say why, not what. Do not add a package when a few lines will do.
- Commit subjects are plain imperative sentences without a prefix, such as "Keep last sets apart for repeated exercises".
- When a change makes `README.md` or a `CLAUDE.md` wrong, fix it in the same change.
