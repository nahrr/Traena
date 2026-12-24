# Personal Trainer

Plan workouts, log every set and follow your progress. Each person has a private account.

| Path | What |
|---|---|
| `apps/api` | .NET 10 minimal API, Dapper, PostgreSQL |
| `apps/mobile` | Expo / React Native app for iOS and Android |

## Run it locally

You need the .NET 10 SDK, Node 26 and Docker.

```sh
docker compose up -d --wait

cd apps/api/src/PersonalTrainer.Api
dotnet user-jwts create --audience http://localhost:5080 --valid-for 90d --output token   # development login
dotnet run                                                                                # http://localhost:5080
```

In development the API applies database migrations when it starts.

```sh
cd apps/mobile
npm ci
cp .env.example .env.local   # paste the token into EXPO_PUBLIC_DEV_TOKEN
npm start                    # w opens a browser. For Expo Go, press s to switch to it, then scan the QR code
```

On a real phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN address and start the API with
`dotnet run --urls http://0.0.0.0:5080`. WSL also needs mirrored networking, or a port forward from Windows.

## Auth0

Real logins need native code, so they work in a development or release build but not in Expo Go.

1. Create an **API**. Its identifier is the audience. Turn on **Allow Offline Access**.
2. Create a **Native** application, and turn on **Refresh Token Rotation**.
3. Add both of these to its allowed callback URLs and its allowed logout URLs:
   - `personaltrainer://YOUR_DOMAIN/ios/com.nahrr.personaltrainer/callback`
   - `personaltrainer://YOUR_DOMAIN/android/com.nahrr.personaltrainer/callback`
4. Fill in the `EXPO_PUBLIC_AUTH0_*` values, clear `EXPO_PUBLIC_DEV_TOKEN`, and make a build with
   `npx eas-cli@latest build --profile development`, `npx expo run:android` or `npx expo run:ios`.

## Deploy the API

`apps/api/Dockerfile` builds a non-root image that listens on port 8080. Configure it with environment variables:

| Variable | Value |
|---|---|
| `ConnectionStrings__Database` | Npgsql connection string |
| `Authentication__Schemes__Bearer__Authority` | `https://YOUR_DOMAIN/` |
| `Authentication__Schemes__Bearer__ValidAudiences__0` | The Auth0 API identifier |
| `ASPNETCORE_FORWARDEDHEADERS_ENABLED` | `true`, only when a trusted proxy is the only way in |

Run the image with the argument `migrate` before each release. The API itself then only needs read and write rights,
not the right to change tables. Put HTTPS in front of it. Health checks are `/health/live` and `/health/ready`.

## Tests

```sh
cd apps/api && dotnet run --project tests/PersonalTrainer.Api.Tests    # needs Docker, or TEST_DATABASE
cd apps/mobile && npm test && npm run typecheck && npm run lint
```

If the API tests say the Docker client version is too new, update Docker Desktop or set `DOCKER_API_VERSION` to the
version the message says is supported.

After changing the API's contract, run the API tests with `UPDATE_OPENAPI=1`, then `npm run generate-api` in
`apps/mobile`. CI fails if either file is out of date.

## Good to know

- **Database changes** are new numbered SQL files in `Migrations`. Never edit one that has been released.
- **A workout is a plan and a session is one time it was done.** Editing a plan never changes history.
- **Sessions work offline.** The phone picks the session's id and `PUT` replaces it, so retries never duplicate.
- **Weights are kilograms** and times are UTC.
