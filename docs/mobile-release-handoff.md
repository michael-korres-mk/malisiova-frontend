# Malisiova: releasing the mobile apps (handoff)

Context for continuing the Android/iOS release of the Malisiova apps with another assistant. Everything described
below is already implemented and tested; what remains is mostly procedural (servers, accounts, stores, signing).

> **Instructions for the assistant:** help me complete the "Remaining work" checklist below, step by step. Ask for any
> value marked `<…>` when you need it. Do not suggest replacing the stack (React + Capacitor + Keycloak + Spring Boot),
> the sign-in design, or the code conventions described here; they are deliberate decisions. When a step needs code or
> configuration changes, tell me exactly which file to change.

---

## 1. The product

- **Malisiova**: management system for tutoring centers (φροντιστήρια), built by **Licnosoft**. First client and pilot
  tenant: **Frontistirio ENA** (`ena`).
- **Users:** staff (admin, secretariat, teachers) and **parents (guardians)** of students, who are **minors**.
- **Features:** grades and tests (with PDF), attendance, written evaluations, announcements, events (with parent
  declarations), taught material, notifications. Meetings and chat exist in the backend but are not in the UI yet.
- **Languages:** Greek (default) and English.

## 2. Architecture

| Part | Technology | Location |
|---|---|---|
| Web app (also packaged as the mobile apps) | React 19, MUI 7, TanStack Router + Query, Vite 6, i18next, TypeScript | `malisiova-frontend` |
| Mobile packaging | Capacitor 8.5.2 (`android/`, `ios/` projects in the frontend repo) | `malisiova-frontend` |
| API | Spring Boot 3.4 (Java 21), Spring Modulith, PostgreSQL 17, Liquibase | `malisiova-backend` |
| Identity | Keycloak 26.2 (OIDC); themed login page `malisiova` | `malisiova-backend/docker/keycloak` |
| Push | Firebase Cloud Messaging (backend has firebase-admin; app has `@capacitor/push-notifications`) | both |

- The API is **stateless**: JWT bearer access tokens from Keycloak, audience `malisiova-api`. The backend maps the
  token to a local user and applies its own roles/rights and record-level access.
- Errors are RFC 7807 problem details: `{ code, detail, message, errors? }`, translated by `Accept-Language`.
- Development machine: **Windows**. No Mac available yet (needed for iOS builds). Android Studio not installed yet.
- Local stack: `docker compose up -d` in the backend (PostgreSQL + Keycloak on :8180), backend on :8080
  (`mvn spring-boot:run -Dspring-boot.run.profiles=dev`), web app on :5173 (`npm run dev`).

## 3. What the mobile apps already do

- **App ID** `gr.licnosoft.malisiova`, app name `Malisiova`. Config: `capacitor.config.ts`.
- Inside the app the web code is served from **`https://app.malisiova.local`** (Android) and
  **`capacitor://app.malisiova.local`** (iOS).
- **Sign-in (in-app, seamless):**
  - Keycloak client **`malisiova-mobile`** (public, Authorization Code + PKCE S256, audience mapper
    `malisiova-api`; redirect and post-logout URI: the API's return page `http://localhost:8080/api/mobile-callback.html*`
    in development, `https://<API host>/api/mobile-callback.html*` in production; web origins
    `https://app.malisiova.local` and `capacitor://app.malisiova.local`).
  - Keycloak returns to `mobile-callback.html` (served by the backend, public), which continues to the app with a
    script navigation: Android's WebView does not let Capacitor serve a page reached through an HTTP redirect.
  - keycloak-js is forced to its `default` adapter (Capacitor defines `window.cordova`, which would select the
    Cordova adapter and redirect to `http://localhost`).
  - Users need Keycloak's default roles, which include `offline_access` (users created in Keycloak get them). Defined in `malisiova-backend/docker/keycloak/malisiova-realm.json`.
  - The Keycloak login page opens **inside the app's WebView** (Capacitor `server.allowNavigation` = the Keycloak
    host), so it looks like the app's own screen. No system browser, no password handling in the app.
  - The app requests scope `openid offline_access`; tokens (access, refresh, id) are kept in **Keychain/Keystore**
    (`@aparajita/capacitor-secure-storage`). Later launches resume silently; sign-out clears them.
    Code: `src/lib/keycloak.ts`, `src/lib/secureStore.ts`.
  - Short-lived access tokens (5 min) + long-lived offline refresh token (Keycloak offline session, default idle
    30 days) → revocable sessions, stateless API.
- **Push notifications** (`src/lib/push.ts`): after sign-in the app asks permission, registers its FCM token with
  `POST /firebase-tokens { deviceSerial, token }` (one row per device, refreshed on re-register); on sign-out it calls
  `DELETE /firebase-tokens/{deviceSerial}`. **Disabled** until Firebase is configured (`VITE_PUSH_ENABLED=1`), because
  registering without `google-services.json` crashes the Android app.
- **Android back button** navigates back; exits on the first page (`src/lib/nativeShell.ts`).
- Safe areas (notch/status bar) handled in CSS; `viewport-fit=cover`.
- Login page tenant logo: `app.malisiova.local` maps to tenant `ena`
  (`docker/keycloak/themes/malisiova/login/resources/js/tenant-branding.js`).

### Build configuration

| File | Purpose |
|---|---|
| `.env.mobile-dev` (committed) | Emulator against the local stack: API `http://localhost:8080/api/`, Keycloak `http://localhost:8180`, client `malisiova-mobile` |
| `.env.mobile.example` (committed) → copy to `.env.mobile` (git-ignored) | Store builds: production API and Keycloak URLs, `VITE_PUSH_ENABLED` |
| `capacitor.config.ts` | Reads `VITE_KEYCLOAK_URL` from the env file to allow in-app navigation to Keycloak; `CAP_ENV=dev` allows plain http on the emulator only |

### Commands (frontend repo)

```bash
npm run android:dev      # build with .env.mobile-dev, sync, adb reverse 8080/8180, run on the emulator
npm run android:open     # open android/ in Android Studio
npm run ios:open         # open ios/ in Xcode (Mac only; Swift Package Manager, no CocoaPods)
npm run build:mobile     # store build with .env.mobile, then cap sync
```

### Backend requirements for the apps

- CORS must allow `https://app.malisiova.local` and `capacitor://app.malisiova.local`
  (`CORS_ALLOWED_ORIGINS`; the dev profile already does).
- Keycloak production realm must contain the `malisiova-mobile` client (copy from the realm file).

## 4. Current state / quality

- Backend: 182 tests (unit + Testcontainers integration) passing. Frontend: 136 unit tests (Vitest), ESLint clean,
  68 Playwright end-to-end tests passing.
- **Nothing is committed to git yet** (large uncommitted refactor in both repos). First action: commit and push.
- Not yet done: production deployment, account provisioning flow, store assets, Firebase project.

## 5. Remaining work (checklist)

### Phase A: foundations
- [ ] Commit and push both repos (branch + PR), set up CI (backend `mvn test` needs Docker for Testcontainers;
      frontend `npm run typecheck && npm run lint && npm test && npm run build`).
- [ ] **Test/production server with HTTPS** and real domains, e.g. `ena.malisiova.licnosoft.gr` (web + `/api`) and
      `auth.malisiova.licnosoft.gr` (Keycloak). Backend env vars: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`,
      `KEYCLOAK_ISSUER_URI`, `KEYCLOAK_AUDIENCE`, `CORS_ALLOWED_ORIGINS`, `APP_API_URL`, `APP_FRONT_URL`,
      `LIQUIBASE_CONTEXTS=default` (never `dev`), mail settings, `SCHEDULING_ENABLED`. Keycloak image with the theme:
      `docker/keycloak/Dockerfile`. Web image: `docker/nginx.production.dockerfile` (frontend).
- [ ] Production Keycloak realm: clients `malisiova-web` and `malisiova-mobile` (redirect URI
      `https://<API host>/api/mobile-callback.html*`; no `malisiova-dev-cli`, no test
      users), SMTP for password reset, brute-force protection (already on), token/session lifetimes.
- [ ] **Account provisioning**: creating a user in the app does not create a Keycloak account; users are linked by
      username at first login. Decide the flow (admin creates both? invitation e-mail with "set password" via
      Keycloak's execute-actions-email?) and implement it.
- [ ] Database backups and restore procedure; logging/monitoring.

### Phase B: Android build on a real phone
- [x] Android Studio installed; the debug app runs on the emulator against the local stack: in-app sign-in,
      return to the app, data from the API, and silent resume after restarting the app are verified.
- [ ] Create `.env.mobile` pointing to the test server; `npm run build:mobile`; install on a real phone.
- [ ] App icon and splash screen (Malisiova brand, primary colour `#2a7a45`), e.g. with `@capacitor/assets`.
- [ ] Android: generate an **upload keystore** and back it up safely; enable Play App Signing.

### Phase C: push notifications
- [ ] Create a Firebase project; add Android app (`gr.licnosoft.malisiova`) → `android/app/google-services.json`.
- [ ] iOS: APNs authentication key (.p8) from the Apple Developer account, uploaded to Firebase; enable the Push
      Notifications capability in Xcode.
- [ ] Backend: Firebase service-account credentials (`app.firebase.credentials-file`) on the server.
- [ ] Build with `VITE_PUSH_ENABLED=1`; test a notification end to end.
- [ ] Optional: notification tap opens the related page (server notification URLs like `assessments/42` must be mapped
      to the app's routes).

### Phase D: iOS
- [ ] Access to a Mac with Xcode (own Mac, cloud Mac, or CI such as Codemagic/Bitrise/Xcode Cloud).
- [ ] Apple Developer Program as an **organisation** (Licnosoft): needs a **D-U-N-S number**; start early (can take
      weeks).
- [ ] Certificates, App ID, provisioning profiles; build with `npm run build:mobile` then Xcode → Archive.

### Phase E: store accounts, listings and compliance
- [ ] Google Play Console developer account (organisation; identity verification).
- [ ] Privacy policy URL (public). Data involves **minors** (grades, attendance, evaluations) and parents' contact data.
- [ ] Google Play **Data safety** form; Apple **privacy nutrition labels**; account deletion option (required by both
      stores: in-app path or web form).
- [ ] GDPR: data processing agreement with the tutoring center, retention periods, DPIA consideration.
- [ ] Store listing in Greek (and English): description, screenshots (phone, tablet for iOS), support e-mail, category
      (Education), content rating questionnaire, target audience (the app is used by parents/staff, not by children).
- [ ] **Demo account** with realistic data (a guardian with a child that has grades/events, and a teacher) for the
      review teams; reviewers must be able to sign in on the production/test server.

### Phase F: testing and release
- [ ] Google Play **internal testing** track and Apple **TestFlight** with a few parents and teachers.
- [ ] Fix feedback; then production release (Play staged rollout; App Store review).

## 6. Open decisions

1. **Multiple centers:** the API URL and login logo are fixed per build. Options: one app per center, or one
   Malisiova app with a center picker (the app would then choose the API URL / Keycloak at runtime).
2. **Account provisioning** flow (see Phase A).
3. **Hosting** provider and domains.
4. **Who publishes**: Licnosoft's developer accounts or the client's.

## 7. Conventions to keep

- Request bodies are Java records (`Save…Request`) separate from response DTOs; entities enforce their own rules;
  time comes from the injected `Clock`; errors are message keys in `messages_el/en.properties`.
- Frontend types stay loose (`Entity = Record<string, any>`), screens are metadata-driven (`EntityList`, `EntityPage`,
  `useEntityEditor`), all user-visible text goes through i18n, dependencies are pinned to exact versions.
- No secrets in the repos; the realm file's test passwords are for local development only.
