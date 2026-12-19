<div align="center">

# Nexus

**Invite-only WebRTC video conferencing with privacy-first attention telemetry, live speech captions, and Gemini-powered debriefs.**

![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5%2F6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![TimescaleDB](https://img.shields.io/badge/TimescaleDB-PG15-FDB515?style=for-the-badge&logo=timescale&logoColor=black)
![LiveKit](https://img.shields.io/badge/LiveKit-SFU-08598F?style=for-the-badge)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-F7DF1E?style=for-the-badge)

</div>

---

## 🎯 Overview

Remote engineering reviews, clinical consultations, and team syncs generate valuable signals—spoken decisions, action items, and participant engagement dynamics—that vanish as soon as a call disconnects. Conventional meeting bots capture video silently without granular participant control, leaving attendees uncertain about what leaves their device and drowning hosts in raw transcripts.

**Nexus** solves this by separating local perception from server-side synthesis inside a self-hosted **LiveKit SFU** architecture:

- **Visual attention sensing stays in the browser:** Head-pose and eye-gaze estimation runs client-side in WebAssembly via **MediaPipe FaceMesh**, smoothed with a hysteresis state machine so raw video frames never leave the user's machine.
- **Participants decide what streams:** An itemized pre-flight lobby grants separate toggles for focus telemetry and server transcription alongside a direct one-click join option without analytics.
- **High-signal outcomes happen automatically:** **Silero VAD** and **Faster-Whisper** convert consented room speech into live WebRTC data-channel captions, **TimescaleDB** stores compressed time-series telemetry for coarse band analytics, and **Google Gemini** synthesizes executive summaries, decisions, owners, and follow-up drafts once the session ends.

---

## ✨ Key Capabilities

- **🎥 LiveKit SFU Video & Stage Collaboration**
  Multi-participant WebRTC rooms supporting adaptive speaker layouts, screen sharing, real-time collaborative vector whiteboarding in a full-stage view above the video filmstrip, persistent in-call chat across side drawers, non-verbal quick signals (`+1`, `ACK`, `HAND`, `CLAP`), and custom in-call keyboard shortcuts (`M`, `V`, `C`, `W`).
- **🛡️ Pre-Flight Hardware Check & Itemized Consent**
  Dedicated pre-flight lobby displaying live camera framing, real-time microphone input metering, and independent opt-in switches for focus estimates and server transcription, plus single-click joining without analytics.
- **🎛️ Live Host Controls & Room Moderation**
  Server-enforced room locking, waiting room admission and denial workflows, mute-all controls, participant spotlighting, removal, and coarse real-time attention band indicators (`Attentive`, `Drifting`, `Away`, `Paused`).
- **🗣️ Real-Time Captions & Audio Intelligence**
  Voice activity segmentation powered by **Silero VAD** paired with **Faster-Whisper** CPU inference streams live closed captions directly over LiveKit data channels while persisting time-aligned transcripts in PostgreSQL.
- **📝 Structured Post-Meeting Debriefs**
  Automatic post-call orchestration via **Google Gemini** (`google-genai`) producing executive summaries, extracted key decisions, structured action items with owners and deadlines, ready-to-send follow-up email drafts, and a keyword-searchable session transcript.
- **📊 TimescaleDB Telemetry & Accessible Analytics**
  Time-series ingestion pipelines persisting `meeting_telemetry` and `focus_events` hypertables in TimescaleDB with automatic columnstore compression and 90-day retention policies, rendered as 30-second trend charts paired with a screen-reader-friendly data table toggle and lowest 2-minute engagement dip windows.
- **🎨 Calibrated OKLCH Interface & 3D Optical Instrument Rig**
  Independent Light and Dark themes crafted in single-source OKLCH color tokens (`Instrument Sans` + `JetBrains Mono`), responsive mobile navigation drawers across phone, tablet, and desktop viewports, `prefers-reduced-motion` support, and a demand-rendered Three.js procedural `OpticalTelemetryRig` alongside a matched SVG instrument view.

---

## 🧱 Tech Stack

| Layer | Technologies & Key Packages |
|---|---|
| **Frontend UI** | React 19, TypeScript, Vite 8, Tailwind CSS 3, OKLCH Design Tokens, Zustand 5, React Router 7, Framer Motion 12, Lucide Icons, React Hot Toast |
| **3D & Spatial Visuals** | Three.js (`0.187`), `@react-three/fiber` (`9.8`), `@react-three/drei` (`10.7`) with procedural studio `<Lightformer>` environment |
| **On-Device Vision & Audio** | MediaPipe FaceMesh (`@mediapipe/face_mesh`), `@vladmandic/face-api`, Web Audio API (`AnalyserNode` time-domain RMS), `FocusStateMachine` hysteresis |
| **WebRTC Media SFU** | LiveKit Server (`livekit/livekit-server`), `livekit-client`, `@livekit/components-react`, Python `livekit` & `livekit-api` |
| **Signaling Backend** | Node.js 20, Express 4, TypeScript 5, Socket.IO 4, Prisma ORM (`5.22`), JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit` |
| **Analysis & AI Backend** | Python 3.12, FastAPI (`0.115`), Uvicorn, Gunicorn, `asyncpg`, PyTorch + Torchaudio, Silero VAD, Faster-Whisper (`1.0.3`), Google GenAI SDK (`2.31.0`) |
| **Data & Caching** | PostgreSQL 15 + TimescaleDB (`timescale/timescaledb:latest-pg15`), Redis 7 (`redis:7-alpine`, `ioredis`) |
| **Infrastructure & Tooling** | Docker Compose (`docker-compose.yml` & `docker-compose.prod.yml`), Nginx reverse proxy + TLS config, GitHub Actions CI |

---

## 🏗️ Architecture

```mermaid
flowchart TB
    Browser["React 19 Web Client (:3000)<br/>OKLCH UI • MediaPipe FaceMesh • Web Audio RMS"]

    subgraph Platform["Core Services"]
        Signaling["Signaling Server (:4000)<br/>Express REST • Socket.IO • Prisma ORM"]
        LiveKit["LiveKit SFU (:7880 / :7881)<br/>WebRTC Video/Audio • Data Channels"]
        Analysis["Analysis API (:8000)<br/>FastAPI • LiveKit Egress • VAD • Whisper"]
    end

    subgraph Data["Persistence & External AI"]
        Postgres["PostgreSQL 15 + TimescaleDB (:5432)<br/>Relational Models • Telemetry Hypertables"]
        Redis["Redis 7 (:6379)<br/>Session Revocation • Rate Limits • Pub/Sub"]
        Gemini["Google Gemini API<br/>Structured Debrief Synthesis"]
    end

    Browser <-->|"REST & Socket.IO (Chat, Whiteboard, Room State)"| Signaling
    Browser <-->|"WebRTC Tracks & Live Captions / Telemetry"| LiveKit
    Browser -->|"Analytics & SSE Streams"| Analysis

    Signaling <-->|"Prisma Migrations & Queries"| Postgres
    Signaling <-->|"Token State & Cache"| Redis
    Signaling -->|"Internal Debrief Trigger"| Analysis
    Signaling <-->|"Moderation & Room Tokens"| LiveKit

    LiveKit -->|"Room Events (Webhooks) & Audio Egress"| Analysis
    Analysis <-->|"asyncpg Telemetry Batch & Transcripts"| Postgres
    Analysis <-->|"Stream State"| Redis
    Analysis -->|"Summarization Prompting"| Gemini
```

---

## 📁 Project Structure

```text
nexus/
├── .github/
│   ├── ISSUE_TEMPLATE/                 # Structured bug report and feature request templates
│   ├── workflows/ci.yml                # Automated workflows for frontend, signaling, and analysis
│   ├── dependabot.yml                  # Automated dependency maintenance
│   └── PULL_REQUEST_TEMPLATE.md        # Contributor PR verification checklist
├── analysis-api/                       # Python FastAPI media analysis & AI debrief service
│   ├── app/
│   │   ├── ml/                         # Silero VAD speech segmentation & Faster-Whisper executor
│   │   ├── models/                     # Pydantic telemetry schemas
│   │   ├── routers/                    # REST & SSE endpoints (/ai, /analytics, /focus, /telemetry, /webhooks)
│   │   ├── services/                   # LiveKit room audio egress & consent verification
│   │   ├── utils/                      # asyncpg TimescaleDB writer, auth dependencies, audio conversion
│   │   └── main.py                     # FastAPI app initialization & lifespan management
│   ├── Dockerfile
│   └── requirements.txt
├── deploy/
│   └── nginx/
│       └── nginx.prod.conf             # HTTPS/TLS reverse proxy & SSE configuration
├── frontend/                           # React 19 + TypeScript + Vite SPA
│   ├── public/
│   │   └── favicon.svg                 # Machined Nexus optical aperture emblem
│   ├── src/
│   │   ├── components/
│   │   │   ├── icons/                  # Custom machined aperture & room control SVG icons
│   │   │   ├── landing/                # Sample debrief showcase modal
│   │   │   ├── layout/                 # Responsive workspace sidebar rail & page container
│   │   │   ├── meeting/                # LiveKit grid, tiles, whiteboard, chat, captions, host drawer
│   │   │   ├── three/                  # Demand-rendered Three.js OpticalTelemetryRig & SVG display
│   │   │   └── ui/                     # Token-backed Button, Input, Switch, Badge, Modal, States
│   │   ├── hooks/                      # FaceMesh, emotion, audio RMS analyzer, and meeting AI hooks
│   │   ├── pages/                      # Landing, Auth, Dashboard, Meetings, Lobby, Room, Summary, Analytics, Settings
│   │   ├── services/                   # Axios single-flight refresh client & typed API wrappers
│   │   ├── store/                      # Zustand auth, meeting, and theme/motion stores
│   │   ├── styles/                     # Single-source OKLCH design tokens
│   │   └── utils/                      # Focus hysteresis FSM, focus geometry, audio math, schedule & summary helpers
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
├── scripts/                            # Operational utilities for local launch, DB backup, and diagnostics
│   ├── backup_db.py
│   ├── backup_db.sh
│   ├── check_db_tables.py
│   ├── controlled_load_test.py
│   ├── probe_physical_microphone.py
│   └── start_nexus_local.ps1           # One-command Windows local environment launcher
├── signaling-server/                   # Node.js + Express + Socket.IO signaling service
│   ├── prisma/
│   │   ├── migrations/                 # Sequential PostgreSQL & TimescaleDB schema migrations
│   │   └── schema.prisma               # User, Meeting, Participant, MeetingSummary, Transcription models
│   ├── src/
│   │   ├── config/                     # PostgreSQL/Prisma, Redis, and JWT initialization
│   │   ├── controllers/                # Auth & meeting lifecycle handlers
│   │   ├── middleware/                 # Auth guards, error boundaries, Redis-backed rate limiters
│   │   ├── routes/                     # /api/auth and /api/meetings Express routers
│   │   ├── services/                   # Meeting lifecycle background scheduler & summary dispatch
│   │   ├── sockets/                    # Real-time Socket.IO room, waiting list, chat & whiteboard handlers
│   │   ├── seedAdmin.ts                # Optional CLI admin seeding script
│   │   └── server.ts                   # HTTP + Socket.IO server entrypoint
│   ├── Dockerfile
│   └── package.json
├── .env.example                        # Local environment variable template
├── .env.production.example             # Production environment variable template
├── CODE_OF_CONDUCT.md                  # Community behavioral expectations
├── CONTRIBUTING.md                     # Contributor setup and PR workflow
├── docker-compose.yml                  # Local multi-container stack orchestration
├── docker-compose.prod.yml             # Production deployment stack with TLS ingress
├── LICENSE                             # MIT License
├── livekit.yaml                        # Local LiveKit SFU port & webhook configuration
└── livekit.prod.yaml                   # Production LiveKit SFU & STUN configuration
```

---

## 🚀 Getting Started

### Prerequisites

- **Docker Desktop** (with Docker Compose v2)
- **Node.js 20+** and **npm 10+**
- **Python 3.10–3.12** with `venv`
- **Google AI Studio API Key** (`GEMINI_API_KEY`) for post-meeting summary synthesis

### 1. Clone & Configure Environment

```bash
git clone https://github.com/gireesh2658/nexus.git
cd nexus
cp .env.example .env
```

Edit `.env` with your local database credentials, secret keys, and Gemini API key.

<details>
<summary>Environment Variable Reference (from <code>.env.example</code> & <code>.env.production.example</code>)</summary>

| Variable | Purpose |
|---|---|
| `APP_DATABASE_URL` | PostgreSQL connection URL used by Prisma in `signaling-server` |
| `TELEMETRY_DATABASE_URL` | PostgreSQL/TimescaleDB URL used by `asyncpg` in `analysis-api` |
| `REDIS_URL` | Redis connection string for session revocation, caching, and rate limiting |
| `JWT_SECRET` | 64+ character cryptographic signing secret for access and refresh JWTs |
| `INTERNAL_API_TOKEN` | Shared internal header token (`X-Internal-Token`) between services |
| `PORT` | Port bound by `signaling-server` (default `4000`) |
| `ALLOWED_ORIGIN` | Comma-separated CORS origin whitelist for browser clients |
| `VITE_SIGNAL_URL` | Signaling server URL consumed by the frontend (`http://localhost:4000`) |
| `VITE_ANALYSIS_URL` | Analysis API URL consumed by the frontend (`http://localhost:8000`) |
| `LIVEKIT_API_KEY` | LiveKit API key synchronized across services and webhook verification |
| `LIVEKIT_API_SECRET` | LiveKit API secret used to mint room tokens and validate webhooks |
| `LIVEKIT_URL` | HTTP/S URL for LiveKit Server SDK control calls |
| `LIVEKIT_WS_URL` / `VITE_LIVEKIT_WS_URL` | WebSocket URL used by WebRTC clients (`ws://localhost:7880`) |
| `GEMINI_API_KEY` | Google AI Studio key used server-side by `analysis-api` |
| `GEMINI_MODEL` | Gemini model identifier (e.g., `gemini-3.5-flash-lite` or `gemini-3.8-flash`) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL/TimescaleDB credentials in production Docker Compose |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME`, `ADMIN_NAME` | Credentials for optional admin seeding via `signaling-server/src/seedAdmin.ts` |

</details>

---

### 2. Run Locally

#### Option A: One-Command Windows Launcher

Start the database, Redis, LiveKit SFU, FastAPI service, Node signaling server, and Vite client automatically:

```powershell
.\scripts\start_nexus_local.ps1
```

Inspect service readiness at any time without launching new processes:

```powershell
.\scripts\start_nexus_local.ps1 -CheckOnly
```

#### Option B: Step-by-Step Local Development

1. **Start Infrastructure Services (`nexus-timescale`, `redis`, `livekit`):**
   ```bash
   docker compose up -d nexus-timescale redis livekit
   ```

2. **Initialize Database Migrations & Start Signaling Server (`http://localhost:4000`):**
   ```bash
   cd signaling-server
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

3. **Start Analysis API (`http://localhost:8000`):**
   ```bash
   cd analysis-api
   python -m venv venv
   # Windows PowerShell:
   .\venv\Scripts\activate
   # Linux / macOS:
   source venv/bin/activate

   pip install -r requirements.txt
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

4. **Start Frontend Development Server (`http://localhost:3000`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

#### Option C: Full Containerized Stack

Run the entire stack with Nginx, Prisma migration automation, LiveKit, TimescaleDB, Redis, Signaling Server, and Analysis API inside containers:

```bash
docker compose up -d --build
```

For HTTPS/TLS production deployments using `deploy/nginx/nginx.prod.conf` and `.env.production`:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

---

## 💻 Usage & Core Workflows

1. **Workspace & Scheduling (`/dashboard`, `/meetings`)**
   Register or sign in at `/login` or `/register` to open the workspace overview. Schedule sessions for a future time or launch instant invite-only rooms by specifying participant usernames, durations, and optional waiting room gating. Invited teammates can accept or decline invitations directly from `/meetings`.
2. **Pre-Flight Check & Granular Consent (`/lobby/:roomId`)**
   Verify camera preview framing and live microphone levels before joining. Toggle **Focus telemetry estimates** and **Live server captions & Gemini debriefs** individually, click **Consent to selected & enter room**, or choose **Join without analytics** to enter with telemetry paused.
3. **Live Room Collaboration (`/room/:id`)**
   Toggle microphone, camera, screen sharing, persistent room chat, live transcripts, non-verbal signals, or stage-takeover **Whiteboard** collaboration. Hosts access the **Host Controls & Estimates** drawer to lock the room, admit/deny waiting participants, mute all, spotlight video feeds, or view non-ranking engagement bands. Customize single-key room shortcuts (`M`, `V`, `C`, `W`), reduced motion, theme (`Light` / `Dark`), and AI defaults in `/settings`.
4. **Analytics & Post-Meeting Debriefs (`/analytics`, `/meeting/:id/summary`)**
   Inspect consented session attention timelines in chart or accessible data-table views alongside lowest 2-minute dip windows on `/analytics`. When the host ends a meeting, `/meeting/:id/summary` displays the generated executive summary, key decisions, assigned action items, copyable follow-up email draft, markdown notes export, and searchable transcript.

<details>
<summary>Operational & Utility Scripts (<code>scripts/</code>)</summary>

| Script | Description |
|---|---|
| `scripts/start_nexus_local.ps1` | Starts Docker infra containers, Node signaling server, Python Analysis API, and Vite frontend with readiness polling |
| `scripts/backup_db.py` / `scripts/backup_db.sh` | Creates compressed custom-format PostgreSQL/TimescaleDB backups |
| `scripts/check_db_tables.py` | Verifies active PostgreSQL and TimescaleDB tables |
| `scripts/probe_physical_microphone.py` | Interactive local microphone input verification utility |
| `scripts/controlled_load_test.py` | Exercises controlled concurrent load against API routes |

</details>

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and review the [Code of Conduct](CODE_OF_CONDUCT.md) before opening an issue or pull request.

## 📄 License

This project is open source and licensed under the [MIT License](LICENSE).
