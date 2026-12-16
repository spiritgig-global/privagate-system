export interface HealthResponse {
  status: "ok";
  service: "rust-api" | "python-processing";
}
