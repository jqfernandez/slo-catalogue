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

1. Scaffold an app shell (this creates `ui/index.html`, the build config and so on):

   ```bash
   npx dt-app@latest create --environment-url https://<your-env>.apps.dynatrace.com
   ```

2. Copy this folder's `ui/` over the generated one, merge `scopes` from `app.config.json`, and add
   the dependencies from `package.json`:

   ```bash
   npm install @dynatrace-sdk/client-service-level-objectives @dynatrace-sdk/client-state @dynatrace/strato-components
   ```

3. Run locally, then deploy:

   ```bash
   npm run start
   ```

   ```bash
   npm run deploy
   ```

Users also need the IAM permissions behind the scopes (`slo:slos:read`, and `slo:slos:write` to edit).

## Files

- `ui/app/catalogue/model.ts`: tag parsing, window formatting, validation
- `ui/app/catalogue/api.ts`: SLO list/update, notes and groups in app state
- `ui/app/catalogue/useCatalogue.ts`: loading and filtering
- `ui/app/components/`: `CatalogueFilters`, `SloTile`, `SloDetails`
