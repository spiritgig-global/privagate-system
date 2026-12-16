# Security model

## Baseline controls

- Synthetic data only until institutional data-governance requirements are implemented.
- Environment-based configuration; no secrets in source control.
- Input validation and configurable request body limits at API boundaries.
- Role-based authorization will gate institutional operations.
- API rate limiting and secure error handling are required before production.
- Temporary processing files use isolated storage and retention limits.
- Original documents and pseudonym mappings are stored separately.
- Audit records contain minimal metadata and never original values or mappings.
- Original or unmasked documents are never sent to external AI providers.
- Malicious uploads, path traversal, archive traversal, and oversized files are rejected.

## Cryptography and certificates

Cryptographic keys are externalized and supplied by managed secret infrastructure.
Processing certificates use signed, non-sensitive event metadata. The foundation
does not contain production signing keys.

## Detection claims

PRIVAGATE does not claim to detect every sensitive entity. Detection coverage,
confidence, false positives, false negatives, and limitations must be reported.
