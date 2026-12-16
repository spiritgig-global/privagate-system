use axum::{
    extract::DefaultBodyLimit,
    http::StatusCode,
    response::Json,
    routing::get,
    Router,
};
use serde::Serialize;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};
use utoipa::OpenApi;

#[derive(Clone, Serialize, utoipa::ToSchema)]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
}

#[derive(OpenApi)]
#[openapi(
    paths(healthz),
    components(schemas(HealthResponse)),
    tags((name = "system", description = "System health and readiness"))
)]
struct ApiDoc;

#[utoipa::path(
    get,
    path = "/healthz",
    responses(
        (status = 200, description = "Service is healthy", body = HealthResponse)
    )
)]
async fn healthz() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        service: "rust-api",
    })
}

async fn readyz() -> Result<Json<HealthResponse>, StatusCode> {
    // Database and Redis readiness checks will be added with the data and
    // integration layers. The local foundation is intentionally dependency-free.
    Ok(Json(HealthResponse {
        status: "ok",
        service: "rust-api",
    }))
}

async fn openapi() -> Json<utoipa::openapi::OpenApi> {
    Json(ApiDoc::openapi())
}

#[tokio::main]
async fn main() {
    tracing_subscriber::registry()
        .with(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let body_limit = std::env::var("REQUEST_BODY_LIMIT_BYTES")
        .ok()
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(1_048_576);

    let app = Router::new()
        .route("/healthz", get(healthz))
        .route("/readyz", get(readyz))
        .route("/openapi.json", get(openapi))
        .layer(DefaultBodyLimit::max(body_limit))
        .layer(tower_http::trace::TraceLayer::new_for_http());

    let host = std::env::var("API_HOST").unwrap_or_else(|_| "0.0.0.0".into());
    let port = std::env::var("API_PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(8080);
    let address = format!("{host}:{port}");

    tracing::info!(address, "starting PRIVAGATE Rust API");
    let listener = tokio::net::TcpListener::bind(&address)
        .await
        .expect("failed to bind API listener");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("API server failed");
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}
