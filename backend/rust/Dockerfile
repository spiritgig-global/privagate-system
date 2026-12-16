FROM rust:1.85-bookworm AS build
WORKDIR /workspace
COPY . .
RUN cargo build --release --bin privagate-api

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /workspace/target/release/privagate-api /app/privagate-api
EXPOSE 8080
USER nobody
ENTRYPOINT ["/app/privagate-api"]
