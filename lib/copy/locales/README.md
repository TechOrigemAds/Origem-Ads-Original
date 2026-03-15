PT-BR remains the active runtime copy.

This folder prepares EN and ES contracts without changing:
- layout
- routes
- runtime locale routing
- redirects
- API contracts

Files:
- `en.ts`
- `es.ts`

Safe future activation path:
1. Add a locale-aware copy adapter that resolves `pt`, `en`, and `es`.
2. Keep PT-BR as the fallback for missing keys.
3. Switch direct imports to the adapter only after UI overflow review.
4. Enable locale selection later, in a dedicated phase.

This phase only prepares copy contracts. It does not activate runtime translation.
