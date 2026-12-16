# Nexus — Consent-Gated WebRTC & Attention Telemetry Platform

Nexus is an invite-only, self-hosted WebRTC video conferencing and meeting intelligence platform built on a **LiveKit SFU** architecture. It combines browser-computed gaze/audio telemetry with temporal hysteresis smoothing, live closed captioning via Faster-Whisper & Silero VAD, TimescaleDB time-series telemetry persistence, and automated post-meeting debriefs via Google Gemini.

---

## Core Architecture & Capabilities

- **WebRTC Audio/Video & Stage Collaboration (LiveKit SFU + Socket.IO)**: Sub-second multi-party rooms with full-stage collaborative whiteboard takeover, persistent room chat, non-verbal signals, host moderation (mute, admit/deny waiting room, spotlight, room lock, remove), and deterministic terminal meeting states (HTTP `410`).
- **On-Device Focus & Audio Telemetry**: Head-pose/gaze scoring runs client-side in WebAssembly (MediaPipe FaceMesh) with hysteresis smoothing (`2500ms` away grace / `800ms` recovery) so video frames never leave the browser. Only numeric band scores publish when consented.
- **Itemized Consent Pre-Flight Lobby**: Per-purpose opt-in controls for Focus Telemetry and Server Speech Captions alongside an equal-weight `Join without analytics` option that explicitly revokes consent for the session.
- **Consent-Enforced Audio Egress & Gemini Debriefs**: LiveKit egress checks `Participant.consentGiven` and user AI preferences before streaming speech to Silero VAD + Faster-Whisper (default multilingual `small`, configurable via `WHISPER_MODEL`) or generating structured post-call summaries (`google-genai`).
- **TimescaleDB Coarse Band Analytics**: `meeting_telemetry` & `focus_events` hypertables standardized on `recorded_at` with 90-day retention, surfaced as coarse estimate bands with a keyboard-accessible `Data table` alternative.
- **Calibrated OKLCH Design System**: Independent Light & Dark themes (`WCAG 2.2 AA` + `APCA |Lc| >= 75`), lazy-loaded Three.js `OpticalTelemetryRig` (`frameloop="demand"`) on `/` with an identical reduced-motion SVG poster fallback.

```text
                       +--------------------------------------------+
                       |           React 19 Frontend (Vite)         |
                       | OKLCH Tokens / MediaPipe / LiveKit Client  |
                       +----------------------+---------------------+
                                              |
                 +----------------------------+----------------------------+
                 | REST / Socket.IO (Signaling, Chat)                      | WebRTC Media / Data Channel
                 v                                                         v
   +---------------------------+                             +---------------------------+
   |  Signaling Server (Node)  |                             |    LiveKit SFU (WebRTC)   |
   | Express / Socket.IO / TS  |                             | Port 7880 (Media & CC)    |
   +-------------+-------------+                             +-------------+-------------+
                 |                                                         | Egress Audio
                 | Prisma ORM (5 Migrations)                               v
                 v                                           +---------------------------+
   +---------------------------+                             |     Analysis API (Python) |
   | PostgreSQL 15 / Timescale | <========================== | FastAPI / Silero VAD      |
   | Port 5432 (nexus schema)  |   asyncpg Telemetry Batch   | Faster-Whisper / Gemini   |
   +---------------------------+                             +---------------------------+
                 |                                                         |
                 +--------------------- Redis 7 (Pub/Sub) -----------------+
```

---

## Stack Summary

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 3, Zustand, Framer Motion, Three.js / React Three Fiber (`@react-three/fiber` + `@react-three/drei`), Lucide Icons.
- **Signaling Server**: Node.js 20, Express, TypeScript, Socket.IO, Prisma ORM, JWT (`access` `15m` + rotating `7d` refresh cookie), LiveKit Server SDK.
- **Analysis API**: Python 3.12, FastAPI, Uvicorn, `asyncpg`, `google-genai`, Silero VAD, Faster-Whisper (default `small`, configurable via `WHISPER_MODEL`).
- **Data & Infra**: PostgreSQL 15 + TimescaleDB (`timescale/timescaledb:latest-pg15`), Redis 7, LiveKit Server, Docker Compose & Nginx (`deploy/nginx/nginx.prod.conf`).

---

## Prerequisites & Environment Setup

1. **Docker Desktop** (Docker Compose v2)
2. **Node.js 20+** and **npm 10+**
3. **Python 3.11 / 3.12** with `venv`
4. **Google AI Studio API key** (`GEMINI_API_KEY`) for post-meeting debrief synthesis

Copy the environment template and set strong secrets (`JWT_SECRET`, `INTERNAL_API_TOKEN`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `GEMINI_API_KEY`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`):

```bash
cp .env.example .env
```

---

## Running Locally

### Windows One-Command Launcher
```powershell
.\scripts\start_nexus_local.ps1
# Or check health only without launching new processes:
.\scripts\start_nexus_local.ps1 -CheckOnly
```

### Manual Step-by-Step Setup

1. **Start Infrastructure Containers** (`nexus-timescale`, `redis`, `livekit`):
   ```bash
   docker compose up -d nexus-timescale redis livekit
   ```
2. **Run Database Migrations & Start Signaling Server (`http://localhost:4000`)**:
   ```bash
   cd signaling-server
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```
3. **Start Analysis API (`http://localhost:8000`)**:
   ```bash
   cd analysis-api
   python -m venv venv
   # Windows: .\venv\Scripts\activate   |   Linux/macOS: source venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
4. **Start Frontend (`http://localhost:3000`)**:
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

---

## Verification & Automated Test Suites

Run the exact verification suites mirrored in [.github/workflows/ci.yml](.github/workflows/ci.yml):

```bash
# 1. Frontend Unit/Store Suites (52 checks), ESLint, & Production Build
cd frontend
npm test
npm run lint
npm run build

# 2. Signaling Server Typecheck & Security/Feature Vitest Suites (19 tests)
cd ../signaling-server
npm run build
npm test

# 3. Analysis API Authorization, Gemini & Egress Tests (18 tests)
cd ../analysis-api
python -m unittest discover -s tests -v
```

---

## Security & Known Operational Boundaries

- **Access Control & Invite Verification**: Access JWTs (`typ: 'access'`, `15m`) are required across REST and Socket.IO; refresh tokens (`typ: 'refresh'`) fail closed with `401`. Analytics endpoints validate meeting membership against Postgres and restrict per-participant breakdowns strictly to the host.
- **Internal Summarization Boundary**: `POST /api/ai/summarize/:id` requires `X-Internal-Token` (`hmac.compare_digest` on bytes) and is blocked from public Nginx routing.
- **Physical Audio Capture**: Automated headless QA validates WebRTC tracks via synthetic media streams; validating a real microphone requires interactive browser audio input (`.\scripts\probe_physical_microphone.py`).
- **Whiteboard Persistence**: Real-time collaborative strokes synchronize over Socket.IO for the active session and are transient after meeting termination.

---

## License

Licensed under the MIT License.
