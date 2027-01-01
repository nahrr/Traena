@AGENTS.md

# This app

The rules above come from Expo. Where they differ from these, these win.

- **Server data** goes through `src/api`: `queries.ts` holds the queries and mutations, `unwrap` turns failures into
  errors with a readable message. Call `invalidateTraining` after a session is added or removed.
- **Training logic** in `src/training` is plain functions without React Native imports, so Vitest can run it. Pass in
  the time and new ids instead of reading them there.
- **Looks** come from `src/ui/theme.ts` and `src/ui/components.tsx`. No hard-coded colours, and every screen works in
  light and dark. Anything you tap is at least `touch` high.
- **Logging a workout must work offline** and survive a restart. Never make it wait for the network.
- **Expo Go must keep working** with the development token. Load native modules it lacks on demand, as
  `src/auth/tokenSource.ts` does.
- Native settings live in `app.config.ts`. There is no `app.json`.

## Commands, from `apps/mobile`

```sh
npm run typecheck
npm run lint
npm test                             # npm test -- src/training runs one folder
npm run e2e                          # needs the database, see README.md
npm run e2e -- training.spec.ts      # one file
```
