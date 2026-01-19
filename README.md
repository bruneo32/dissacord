# Dissacord
Basic structure for a mobile app + server api, feature discord frontend clone.

# Repo structure
- [application](application) - Tauri application (for android, linux and windows)
  - [application/src/app](application/src/app) - Tauri app frontend (Angular)
  - [application/src-tauri/src](application/src-tauri/src) - Tauri app middleware backend (Rust)
- [server](server) - PHP Server backend
  - [server/server.php](server/server.php) - PHP Slim router
