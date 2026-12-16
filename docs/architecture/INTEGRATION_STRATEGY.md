# Integration strategy

All clients communicate with one versioned Rust API contract. The frontend service
abstraction allows the web demo to switch between mock and API implementations
without changing UI components.

## Future clients

- React Native + Expo mobile apps
- Tauri 2 desktop apps
- WXT + React browser extensions
- Telegram and bot gateway adapters
- REST SDKs and authorized gateway integrations

Each client uses shared schemas and authentication semantics. Python processing
is internal and does not become a public multi-client API contract.
