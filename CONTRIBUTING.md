# Contributing to Nexus

Contributions from the open-source community are welcome. Follow the workflow below to set up your environment, validate changes, and open a clean pull request.

## Getting Started

1. Fork the repository on GitHub and clone your fork locally.
2. Enable the repository secret-guard hook so accidental `.env` files, keys, or personal paths cannot be committed:
   ```bash
   git config core.hooksPath .githooks
   ```
3. Copy `.env.example` to `.env` and populate local configuration values. Never commit real API keys, tokens, passwords, or `.env` files.
4. Follow the local setup steps in [README.md](README.md) to run infrastructure containers, `signaling-server`, `analysis-api`, and `frontend`.

## Making Changes

1. Create a focused branch from `main` (e.g., `git checkout -b feat/your-change`).
2. Keep frontend tokens sourced from `frontend/src/styles/tokens.css`, keep backend changes scoped cleanly across routes/controllers/services, and ensure no secrets or PII are written to logs.
3. Verify builds and automated checks before pushing:
   - `frontend`: `npm run lint`, `npm run build`, and `npm test`
   - `signaling-server`: `npx prisma generate`, `npm run build`, and `npm test`
   - `analysis-api`: `python -m unittest discover -s tests -v`

## Opening a Pull Request

1. Ensure `git diff` contains only intended files and no personal machine paths, `.env` values, or backup artifacts.
2. Complete the pull request checklist provided in `.github/PULL_REQUEST_TEMPLATE.md`.
3. Every pull request targets `main` and runs the CI checks in `.github/workflows/ci.yml`.
