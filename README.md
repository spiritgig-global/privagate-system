# PRIVAGATE

**Protect Before You Share.**

PRIVAGATE is a privacy and data-protection platform for detecting, classifying,
pseudonymizing, and protecting sensitive institutional data before it leaves an
organization.

This repository is in foundation stage. The institutional dashboard is planned,
while the initial web app runs independently from backend services using a mock
protection service.

## Repository layout

- `apps/web` - institutional Next.js client
- `backend/rust` - authoritative API, policy, protection orchestration, and audit services
- `backend/python` - extraction, OCR, NLP, and experimental classification services
- `packages/*` - shared design, UI, API, localization, and schema contracts
- `infrastructure/` - Docker, reverse proxy, and monitoring configuration
- `docs/` - architecture, security, API, and development documentation
- `datasets/` - synthetic and benchmark data only

## Prerequisites

- Node.js 22+
- pnpm 10+
- Rust stable with Cargo
- Python 3.12+
- Docker Desktop or Docker Engine + Compose (optional for infrastructure)

## Quick start

```powershell
corepack enable
corepack prepare pnpm@10.15.1 --activate
pnpm install
pnpm --filter @privagate/web dev
```

The web demo does not require Rust, Python, PostgreSQL, or Docker.

## Full local environment

```powershell
docker compose up --build
```

Services:

- Web: http://localhost:3000
- Rust API: http://localhost:8080/healthz
- Python processing: http://localhost:8000/healthz
- PostgreSQL: localhost:5432
- Redis: localhost:6379
