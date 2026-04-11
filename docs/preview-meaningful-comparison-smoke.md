# Preview meaningful comparison smoke

## Status
PASS local + PASS GitHub preview.

## Environment
GitHub Actions environment: `preview`

### Variables
- `APP_ORIGIN`

### Secrets
- `SMOKE_TENANT_NO_COMPARISON`
- `SMOKE_TENANT_COMPARISON_READY`
- `SMOKE_TENANT_ACTIVE_SUBSCRIPTION`

## Validated checks
- `unauth_preview_redirect`
- `active_subscription_goes_dashboard`
- `no_comparison_not_ready`
- `comparison_ready_pair_exists`

## Expected outcomes
- unauthenticated `/preview` redirects to `/login?next=%2Fpreview`
- active subscription tenant resolves to `/dashboard`
- no-comparison tenant keeps `comparisonReady = false`
- comparison-ready tenant exposes a valid `comparisonPair`

## Operational note
The canonical fixture values live only in the GitHub Actions environment `preview`.
Do not commit tenant UUIDs to the repository.
Do not rediscover or rotate these fixtures unless the smoke data is intentionally reseeded.
