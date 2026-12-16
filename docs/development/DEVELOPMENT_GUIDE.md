# Development guide

## Windows PowerShell

```powershell
corepack enable
corepack prepare pnpm@10.15.1 --activate
pnpm install
pnpm --filter @privagate/web dev
```

## Rust

```powershell
rustup update stable
cd backend/rust
cargo check
cargo test
cargo run --bin privagate-api
```

## Python

```powershell
cd backend/python
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -e ".[dev]"
pytest
python -m privagate_processing.main
```

## Docker

```powershell
docker compose config
docker compose up --build
```

The frontend is intentionally usable with Docker and backend services stopped.

## Database migrations

SQLx migrations will live in `backend/rust/migrations`. Migrations must be forward
compatible and reviewed for institutional data-retention constraints.
