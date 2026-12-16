# PRIVAGATE system architecture

## Core principles

- Rust is the authoritative API, policy, orchestration, certificate, and audit engine.
- Python is a specialized processing subsystem for OCR, extraction, NLP, and experimental classification.
- The web application consumes a `ProtectionService` interface. `MockProtectionService` enables an independent demo; `ApiProtectionService` will call the Rust API.
- Shared API contracts and schemas are versioned independently from UI implementation details.
- Original documents and pseudonym mappings are separated and never logged together.

## Runtime topology

```text
web / mobile / desktop / extension / bot
                    |
                    v
        Rust API gateway (Axum)
                    |
       +------------+------------+
       |                         |
Protection/policy core      Python processing
       |                         |
  PostgreSQL                 temporary files
       |
     Redis
```

## Initial repository boundaries

The Rust workspace contains API, core, detection, policy, pseudonymization,
certificate, and audit crates. The Python package exposes its own health endpoint
and remains independently testable.

## Processing isolation

External AI providers receive only explicitly approved, masked content. Processing
temporary files are isolated, access-controlled, short-lived, and deleted by a
documented secure-deletion policy.
