# SLO Catalogue — Dynatrace app

Shows every platform SLO as a tile (name, target %, window, latency target in ms) that you can filter
by one app ID, several, or a saved group. Click a tile to open a sidebar with details, editable
targets and shared notes.

## Data conventions

Dynatrace SLOs have no built-in app ID or latency fields, so the catalogue uses **SLO tags**:

| What | Where it lives | Example |
|---|---|---|
| App ID (one or more) | tag `appid:<id>` | `appid:checkout` |
| Latency target (ms) | tag `latency-target-ms:<n>` | `latency-target-ms:300` |
| Target % and window | the SLO's own `criteria` (`target`, `timeframeFrom`) | `99.5`, `now-30d` → "30 days" |
| Notes | app state key `slo-note:<sloId>` (shared, not on the SLO) | free text |
| App ID groups | app state key `appid-groups` (shared) | `{"Payments team": ["checkout","billing"]}` |

You can change the tag keys in `ui/app/catalogue/model.ts` (`APP_ID_TAG`, `LATENCY_TAG`).

Saving a target or latency change re-reads the SLO and writes it back with its version
(optimistic locking), so a concurrent edit elsewhere gives a clear "changed by someone else" error
rather than overwriting it.

## Setup

Requires Node.js 20.19+ (`dt-app` officially supports Node 24).

1. Set `environmentUrl` (and, if you like, `app.id`) in `app.config.json`.

2. Install dependencies:

   ```bash
   npm install
   ```

3. Run locally against your environment (opens a browser to sign in):

   ```bash
   npm run start
   ```

4. Typecheck, build, and deploy:

   ```bash
   npm run typecheck
   ```

   ```bash
   npm run build
   ```

   ```bash
   npm run deploy
   ```

The build output goes to `dist/ui`. TypeScript settings live in `ui/tsconfig.json`, which is where
`dt-app` expects them.

Users also need the IAM permissions behind the scopes (`slo:slos:read`, and `slo:slos:write` to edit).

## Tests

```bash
npm test
```

Unit tests (Vitest) cover tag parsing, window formatting, validation and app ID filtering.

## GitLab CI/CD

`.gitlab-ci.yml` runs three stages in a `node:24` container:

1. **build**: `npm ci` and `dt-app build --optimize` (minified production build, type-checked); `dist/` is kept as a job artifact.
2. **test**: typecheck and Vitest, with a JUnit report shown in the merge request.
3. **deploy** (default branch and tags only): packages `dist/` into the installable app bundle
   (`dt-app deploy --dry-run --skip-build`, which writes `out/*.zip`) and uploads it to Artifactory at
   `<repo>/slo-catalogue/<version>/slo-catalogue-<version>.zip`. Tags publish as the tag name;
   default-branch builds publish as `<app.config version>-<short sha>`.

Set these under **Settings → CI/CD → Variables**:

| Variable | Example | Notes |
|---|---|---|
| `ARTIFACTORY_URL` | `https://artifactory.example.com/artifactory` | base URL including `/artifactory` |
| `ARTIFACTORY_REPO` | `dynatrace-apps-local` | a *generic* repository |
| `ARTIFACTORY_TOKEN` | — | access token with deploy rights; masked + protected |
| `DT_ENVIRONMENT_URL` | `https://abc12345.apps.dynatrace.com` | used to package the bundle |
| `DT_APP_OAUTH_CLIENT_ID` / `DT_APP_OAUTH_CLIENT_SECRET` | — | only if packaging asks for auth |

## Files

- `ui/app/catalogue/model.ts`: tag parsing, window formatting, validation
- `ui/app/catalogue/api.ts`: SLO list/update, notes and groups in app state
- `ui/app/catalogue/useCatalogue.ts`: loading and filtering
- `ui/app/components/`: `CatalogueFilters`, `SloTile`, `SloDetails`
