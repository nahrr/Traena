---
name: change-api
description: Change Traena's API contract or database from SQL through to the app's types. Use when adding or changing an endpoint, a request or response field, validation, or a table.
---

Work in this order, so that each step is checked by the next. Skip steps that do not apply.

1. **Database.** Add the next numbered file in `apps/api/src/Traena.Api/Migrations`. It runs on a database that already
   has data, so give new required columns a default or fill them in. The old API version may still be running while it
   is applied, so do not drop or rename something that version uses.
2. **API.** Change the contract, the store and the endpoint in the feature's folder.
3. **Tests.** In `apps/api/tests/Traena.Api.Tests`, cover the behaviour, a rejected input and another user's access.
4. **OpenAPI document.** In `apps/api`, run `UPDATE_OPENAPI=1 dotnet run --project tests/Traena.Api.Tests`.
5. **App types.** In `apps/mobile`, run `npm run generate-api`, then `npm run typecheck` to find the code to update.
6. **App.** Update `src/api/queries.ts` and the screens. Sessions waiting on the phone may have been saved by an older
   app version, so the API must keep accepting them.
7. Read the diff of `openapi.json`. Removing or renaming a field, or making an optional one required, breaks apps that
   are already installed. Say so clearly if the change does that.
8. Run the `check` skill.
