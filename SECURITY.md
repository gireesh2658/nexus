# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Nexus**, please report it **privately** rather than opening a public GitHub issue.

- **Preferred Channel:** Open a private report via [GitHub Security Advisories](https://github.com/gireesh2658/nexus/security/advisories/new).
- **Include:** A clear description of the affected component, reproduction steps, and potential impact.

Do not include real API keys, tokens, or user credentials in reports.

## Security Practices for Self-Hosters & Contributors

- Generate unique cryptographic secrets for `JWT_SECRET`, `INTERNAL_API_TOKEN`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and database credentials rather than copying example values.
- Keep `.env` and `.env.production` strictly excluded from version control.
- Rotate `GEMINI_API_KEY`, `JWT_SECRET`, and `LIVEKIT_API_SECRET` immediately if a host environment is ever compromised.
- Never place private credentials in `VITE_*` frontend variables, which are embedded into public client bundles.
