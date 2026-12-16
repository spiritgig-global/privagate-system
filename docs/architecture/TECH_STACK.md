# Technical stack

## Frontend

- Next.js and React with TypeScript
- Tailwind CSS
- pnpm workspaces and Turborepo
- Shared design tokens, UI, i18n, API, and schema packages
- Future mobile, desktop, extension, and bot clients use the same API contracts

## Rust backend

- Rust stable, Axum, Tokio, Serde
- SQLx for PostgreSQL and migrations
- Tracing for structured telemetry
- Utoipa for OpenAPI documentation
- RustCrypto crates for cryptographic primitives when implemented

## Python processing

- Python 3.12+
- FastAPI and Pydantic
- spaCy and Microsoft Presidio for NLP experiments
- OpenCV, PyMuPDF, python-docx, and OCR engines for specialized processing

## Infrastructure

- PostgreSQL 17
- Redis 7
- Docker Compose for local development
- Nginx and monitoring configuration can be added before production deployment
