# Malisiova (frontend)

React 19 + TypeScript single-page app for the Malisiova tutoring center management system.

| Concern | Choice |
|---|---|
| UI | Material UI 7, themed from the Malisiova design tokens (`src/lib/theme.ts`, `src/styles/design-system.css`) |
| Routing | TanStack Router, **file-based**: every file under `src/routes` is a route (`src/routeTree.gen.ts` is generated) |
| Data | axios + TanStack Query |
| Auth | Keycloak (keycloak-js, Authorization Code + PKCE); the app signs in before it renders |
| i18n | i18next with the Greek / English files in `src/locales` |
| Rich text | Tiptap |
| Tests | Vitest + Testing Library unit tests; Playwright end-to-end (`e2e/`): API and UI tests against the real stack |
| Lint | ESLint 9 flat config (`eslint.config.js`) |

The previous Vue 3 / Vuetify version is archived in `../malisiova-frontend-vue-backup-2026-10-15.tgz`.

## Development

Requirements: Node 20+, and the backend stack running (see `malisiova-backend/README.md`: PostgreSQL and Keycloak
via `docker compose up -d`, the API with the `dev` profile).

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. Test users and their passwords are in the backend's `docker/keycloak/malisiova-realm.json`.

Configuration comes from `.env.development` (local) or `.env.production` (copy `.env.example`); none of the values are secrets.

## Structure

```
src/
  main.tsx            Keycloak sign-in → profile → router (the router is created after sign-in)
  router.ts           router instance, route context and per-route metadata (breadcrumb title)
  routes/             file-based routes; "_staff" is a pathless layout that admits staff only,
                      "guardian/route.tsx" requires a selected child; {-$id} marks an optional id
  components/
    entity/           metadata-driven screens: EntityList, EntityPage + useEntityEditor, FormField (every
                      field type, incl. GridField and FileField), FormSection, ListPager, RichTextEditor
    common/           ButtonLink (typed router link as an MUI button), BackLink, ErrorSummary, RichText
    layout/           navigation bar, breadcrumbs, footer, accessibility toolbar, activity bar
  features/           the screens: attendance, grades, evaluations, announcements, events,
                      taught materials, users, dashboards, parent pages (each built on components/entity)
  lib/                API client, session (profile, selected child), i18n, formatting, validation, files,
                      typed link targets (links.ts), theme
  locales/            el.json / en.json: flat keys, "{name}" placeholders
  test/               Vitest setup (Keycloak mocked) and render helpers
```

### Metadata-driven screens

Every screen is built from the generic components: a feature describes its form and list as data.

```tsx
const fields: FieldConfig[] = [
  { id: 'title', type: 'textarea', label: t('Announcement Title'), required: true },
  { id: 'departments', type: 'select', object: true, multiple: true, label: t('Department'), options },
  { id: 'description', type: 'richtext', label: t('Announcement Details'), required: true },
]
<EntityPage title={…} listLink={{ to: '/admin/announcements-list' }} mode={mode} editor={editor} sections={[{ fields }]} />
```

**EntityList** (`components/entity/EntityList.tsx`)

| Prop | |
|---|---|
| `endpoint`, `path` | resource (delete / cache key) and where rows come from; `path` may be built from the filters |
| `paged` | `true` (default): Spring page with page / size / sort; `false`: one response with every row |
| `select`, `keyFigures` | non-paged: pick the rows out of the response (`data => data.grades`), key figures above them |
| `columns` / `layout: 'cards'` + `renderCard` | a table (default) or one card per row |
| `filters`, `filterValues`, `onFiltersChange`, `prompt` | filter fields sent as query parameters; nothing loads while a required filter is empty; filters are remembered for the visit |
| `createLink`, `viewLink`, `editLink`, `rowActions`, `allowDelete` | typed link targets and row actions (link or async action, `show` / `disabled` per row) |

**EntityPage + useEntityEditor**

- `useEntityEditor({ endpoint, id, loadPath, loadParams, load, loadKey, loadEnabled, editTransformation, dataTransformation, savePath, saveMethod, applyResponse })`:
  load from `${endpoint}/${id}`, another path, or a custom loader; save with POST / PUT (or a fixed method and path);
  `save(transform)` adjusts the body per action; `applyResponse` shows the saved record.
- `EntityPage` props: `sections` (each with optional `description`, `summary` status line and `actions` that change the
  record, e.g. "Mark all present"), `submitActions` (several save buttons, each with a body `transform` and its own
  success message, e.g. "Save as draft" / "Publish to parents"), `stay` (no navigation after saving), `heading`,
  `onFieldChange` (pure: reset dependent fields), `onEdit` (side effects of a change).

**FormField types**: text, email, number, textarea, richtext, select (`object`, `multiple`, `autoSelect`), radio,
choice (toggle buttons with icons), checkbox, switch, date, datetime-local, time, hidden, plus:

- `grid`: an editable table of rows; `columns` are field configs of the row (read-only text, text, select, choice,
  checkbox …) with per-row `disabledWhen`, `pattern` / `rules` / `validate` checked as the user types; `rowLabel` names
  each row's inputs for screen readers.
- `file`: PDF upload (straight away, `maxBytes`), open, replace / remove; `multiple` keeps a list.

Validation: `required`, `rules` (email, phone, url, grvat, iban, minvalue, maxvalue), `pattern`, `maxLength`,
`validate`. Messages come from the locale files.

### Links

Link targets are typed against the generated route tree (`lib/links.ts`): `LinkTarget` is `{ to, params, search }`
where a wrong path, a missing param or an unknown search key is a compile error. Use `ButtonLink`
(`createLink` over an MUI Button) or the router's `Link` with a spread target; navigation items use `StaticRoutePath`.

### API contract

Every request carries the access token and `Accept-Language: el|en` (the UI language). Errors are RFC 7807 problem
details (`{ type, title, status, detail, code, message, errors? }`), already translated: `apiErrorMessage` shows
`errors` (joined), else `detail`, else `message`. 400 validation, 401 unauthenticated (sign in again), 403 forbidden,
404 not found. Record actions are `POST /{resource}/{id}/acknowledge`; recipient lists are
`GET /{resource}/{id}/recipients` (paged).

## Commands

```bash
npm run dev          # development server
npm run build        # type check + production build (dist/)
npm run typecheck    # TypeScript (app, unit tests, e2e, configs)
npm run lint         # ESLint (typescript-eslint, react-hooks, react-refresh), no warnings allowed
npm test             # unit tests (Vitest + Testing Library, jsdom)
npm run test:watch   # unit tests in watch mode
npm run test:e2e     # all Playwright tests (starts the dev server if needed)
npm run test:e2e:api # API tests only
npm run test:e2e:ui  # UI tests only
```

Unit tests live next to the code (`*.test.ts(x)`); the API module and Keycloak are mocked. End-to-end tests (`e2e/`)
need the backend stack.

## Deployment

`docker/nginx.production.dockerfile` builds the app and serves `dist/` with nginx (unknown paths fall back to
`index.html`, as the routes are client-side).
