# Traena

A training log for your phone. Plan your workouts, log each set with one tap and see your progress over time.

<p>
  <img src="docs/train.png" width="240" alt="List of planned workouts">
  <img src="docs/workout.png" width="240" alt="Logging bench press sets, with a rest timer">
  <img src="docs/progress.png" width="240" alt="Bench press progress with estimated one-rep max">
</p>

- **Plan** workouts from a built-in exercise list, or add your own exercises.
- **Log** sets that start from what you lifted last time, with a rest timer between them.
- **Train offline.** Every set is saved on the phone at once, and finished workouts upload when you are online.
- **Follow** your heaviest set, volume and estimated one-rep max for each exercise.
- **Private accounts.** Nobody else sees your training, and you can delete all of it in the app.

Traena is in early development and is not in the app stores yet. It covers strength training today.

## What is in here

| Path | What |
|---|---|
| `apps/api` | .NET 10 minimal API, Dapper, PostgreSQL |
| `apps/mobile` | Expo / React Native app for iOS and Android |

## Run it locally

You need the .NET 10 SDK, Node 26 and Docker.

```sh
docker compose up -d --wait

cd apps/api/src/Traena.Api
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
   - `traena://YOUR_DOMAIN/ios/com.nahrr.traena/callback`
   - `traena://YOUR_DOMAIN/android/com.nahrr.traena/callback`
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

## Secrets

No secrets belong in this repo. The only password in it, `postgres`, is for the local database.

- **App settings** go in `apps/mobile/.env.local`, which git ignores. Everything named `EXPO_PUBLIC_` is built into the
  app where anyone can read it, so never put a secret there. The Auth0 domain, client ID and audience are not secret.
- **The development signing key** is kept by `dotnet user-jwts` outside the repo.
- **In production**, give the API its database connection string as an environment variable from your host's secret store.

## Tests

| Tests | What they cover | Run |
|---|---|---|
| **API** (`apps/api/tests`) | Every endpoint against a real Postgres: login, access between users, validation, progress numbers | `dotnet run --project tests/Traena.Api.Tests` in `apps/api` |
| **Logic** (`src/**/*.test.ts`) | Logging sets, number input, uploading later | `npm test` in `apps/mobile` |
| **End to end** (`apps/mobile/e2e`) | The app in a phone-sized browser with the real API: training offline, restarts, progress, deleting data | `npm run e2e` in `apps/mobile` |

- **API tests** start their own database in Docker. Set `TEST_DATABASE` to a connection string to use another server.
  If they say the Docker client version is too new, update Docker Desktop or set `DOCKER_API_VERSION` to the version
  the message says is supported.
- **End-to-end tests** need the local database, and a browser the first time: `npx playwright install --with-deps chromium`.
  They start the API and app, or use the ones already running. Every test has its own user, so your data is left alone.
- **On a phone**, check these by hand before a release, because a browser cannot: Auth0 login, vibration, the keyboard
  covering inputs, and the rest timer after the screen has been locked.

Add a test where a mistake would hurt: an API test for anything about data or access, a logic test for calculations,
and an end-to-end test only for something people do often. Fix a bug by first writing the test that shows it.

`npm run typecheck` and `npm run lint` check the app's code. After changing the API's contract, run the API tests with
`UPDATE_OPENAPI=1`, then `npm run generate-api` in `apps/mobile`. CI fails if either file is out of date.

## Good to know

- **Database changes** are new numbered SQL files in `Migrations`. Never edit one that has been released.
- **A workout is a plan and a session is one time it was done.** Editing a plan never changes history.
- **Sessions work offline.** The phone picks the session's id and `PUT` replaces it, so retries never duplicate.
- **Weights are kilograms** and times are UTC.
