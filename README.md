# VirtualMart – Immersive 3D Shopping Experience

Run each service from its own directory in separate PowerShell terminals.
Copy each .env.example to .env on a fresh checkout. Keep secrets out of Vite variables.

## Frontend

Use Node 22.18 or later in the 22.x line. Run `npm.cmd ci` on a fresh checkout,
then `npm.cmd run dev`. Open http://localhost:5173. Vite proxies /api to port 8080.

## Backend

Use JDK 21 and the Maven Wrapper from backend. Follow the [API and testing guide](backend/API.md)
for database setup, JWT configuration, Swagger UI and an isolated integration test.
Run `.\mvnw.cmd package` before testing. The API needs the initialized MySQL schema
and a private signing secret to start. Start Spring Boot before opening the storefront. Without a running API, the
storefront displays a retry screen. The development proxy expects port 8080.
For a separate API origin set VITE_API_BASE_URL to its complete base including
/api before starting Vite or building the app. Allow the exact frontend origin
in FRONTEND_ORIGINS. A deployed relative /api requires a reverse proxy.

## Shopping data

The frontend reads all pages of the active product catalogue on app load.
Search filters those results locally. Store entry fetches aisles, shelves and
positions. Database coordinates are the display anchors. Extra vertical copies
and reverse shelf faces are procedural. Guest quantities use localStorage keyed
by SKU, including compatibility with the initial VM-000 series. On login the app
merges quantities up to available stock using the authenticated cart version.
JWTs are scoped to the browser tab session. The backend validates inventory on
cart changes and at checkout. Reload for fresh data after external changes.

## End-to-end verification

Requires JDK 21, MySQL 8 binaries, Node 22 and Google Chrome on Windows.
From the project root, use PowerShell with JAVA_HOME set to JDK 21.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run build
Set-Location ../backend
.\mvnw.cmd package
$env:VM_REGRESSION = '1'
powershell.exe -NoProfile -File .\verify-api.ps1 -Integration
```

The verification harness runs a disposable database, Spring Boot and Vite on
temporary loopback ports. It checks MySQL rows created by Chrome, including
profile edits, carts, orders, payment records and stock changes. It also tests
an inventory placement change and error recovery. Omit VM_REGRESSION to skip
the extra browser regression suite. Do not put production API URLs in the
test build. Use the default VITE_API_BASE_URL=/api.