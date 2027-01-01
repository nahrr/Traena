# API

Each folder in `src/Traena.Api/Features` has `*Contracts.cs` (requests and responses), `*Endpoints.cs` (routes) and
`*Store.cs` (SQL). Follow that split. New stores are registered, and new route groups mapped, in `Program.cs`.

- **Every query on user data filters on the owner.** Take the id from `CurrentUser`, never from the request. Someone
  else's data answers 404, not 403. Cover new routes in `SecurityTests.cs`.
- **SQL** is handwritten and parameterized, in raw string literals, with the `CancellationToken` passed on.
- **Validate at the edge** with attributes on the request record, and keep the limits equal to the `check` constraints
  in the database.
- **Return `TypedResults`** with every outcome in the signature, because the OpenAPI document is built from it.
- **Migrations** are numbered SQL files in `src/Traena.Api/Migrations`. Add a new one. Never edit one that is on `main`.
- Warnings are errors. After changing packages, run `dotnet restore` and commit `packages.lock.json`.

## Commands, from `apps/api`

```sh
dotnet build
dotnet format --verify-no-changes              # without the flag it fixes the files
dotnet run --project tests/Traena.Api.Tests    # not `dotnet test`. Needs Docker, or TEST_DATABASE
dotnet run --project tests/Traena.Api.Tests -- -class Traena.Api.Tests.SecurityTests
```
