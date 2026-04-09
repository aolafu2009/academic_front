# Frontend Engineering Guide

## 1. Code style and commenting
- Lint: ESLint (`npm run lint`)
- Format: Prettier (`npm run format`)
- Keep comments minimal and focused on non-obvious logic.
- Prefer small, pure utility functions and explicit naming.

## 2. Layering recommendation (Vue project)
- `views/`: page composition and UI state orchestration only.
- `services/`: API requests and cross-page business capabilities.
- `validators/`: input/output validation and normalization.
- `utils/`: stateless helpers (storage, format, etc).
- `router/`: route definitions and navigation guards.

## 3. Security and configuration
- Keep runtime config in `.env.*`; commit only `.env.example`.
- Never hardcode secret/private keys in source code.
- Frontend can safely expose public key (e.g. payment public key), but must still be configurable.

## 4. Production behavior (Frontend equivalent to Laravel "no debug")
- Do not show stack traces to users.
- Log technical details to console and optional remote endpoint (`VITE_APP_LOG_ENDPOINT`).
- Keep `index.html` non-cache and static assets immutable-cache.

## 5. N+1 in frontend
- Typical anti-pattern: API call in a loop (`for/forEach/map` with `await`).
- Prefer batch API, backend join/expand endpoints, or `Promise.all` with concurrency control.
- Current project baseline scan: no obvious request-in-loop pattern found.
