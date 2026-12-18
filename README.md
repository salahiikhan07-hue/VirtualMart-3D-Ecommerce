# VirtualMart

**Immersive 3D shopping with a shared web storefront, order fulfillment and delivery tracking.**

Customers can explore a supermarket in first person or shop from a conventional product list. Both views use the same catalog, basket and checkout. A fresh installation includes 88 products in 12 categories, with prices in Indian rupees. Online payment is a simulation and moves no money.

![VirtualMart supermarket entrance with produce displays and overhead signs](docs/market-entrance.png)

[Quick start](#run-locally) · [Demo](#demo-walkthrough) · [API](#rest-api) · [Deployment](#deployment-options) · [QA report](TESTING.md)

## Features

- **Shopping** — Search the catalog, filter by category, inspect and rotate products, adjust quantities and review discounts and delivery charges. Guest baskets persist in the browser and merge on sign-in.
- **Virtual store** — Walk through aisles, collect a basket or push a trolley, open refrigerated displays, visit four checkout counters and switch camera views. The store includes staff and animated shoppers.
- **Orders** — Save addresses, check out with cash on delivery or demo approval/decline, view order history, track fulfillment, cancel eligible orders and print invoices.
- **Administration** — Manage products, categories, stock, shelf placement, customers, orders and delivery accounts. Review payments, sales and low stock. Download a CSV report.
- **Delivery** — Assign drivers, share location with consent, view a map on demand and confirm handoff with a customer code. Notifications use polling. External confirmation email requires SMTP.

| Produce aisle | Trolley and shoppers |
| --- | --- |
| ![Fruit crates and prices](docs/produce-display.png) | ![Third-person trolley view](docs/trolley-view.png) |

## Technology and architecture

| Layer | Implementation |
| --- | --- |
| Browser | React, Vite, JavaScript, React Router, Axios, Lucide, CSS |
| 3D | Three.js, React Three Fiber, Drei, procedural geometry and instancing |
| API | Java 21, Spring Boot, Spring Web, Validation, Security, JWT, JPA and JDBC |
| Persistence | MySQL 8, InnoDB, migrations and SQL seed data |
| QA and delivery | Playwright, Chrome, Maven Wrapper, Docker Compose, Caddy |

```mermaid
flowchart LR
  Shop[React catalog] --> Basket[Shared basket]
  Store[3D supermarket] --> Basket
  Basket --> API[Spring Boot REST API]
  Admin[Admin dashboard] --> API
  Driver[Delivery dashboard] --> API
  API --> Auth[JWT and role checks]
  Auth --> Services[Transactional services]
  Services --> DB[(MySQL)]
  Services -. optional .-> Mail[SMTP]
```

| Directory | Contents |
| --- | --- |
| `frontend/` | Browser app, public images, Vercel config and Playwright tests |
| `backend/` | API, Maven Wrapper, Dockerfile, startup and isolated verification scripts |
| `database/` | Ordered migrations, sample catalogs, initialization and verification queries |
| `deployment/` | Full-stack Compose, reverse proxy and private deployment rehearsal |
| `docs/`, `tests/` | Screenshots, operator guides and repository audit |
| `assets/` | Source asset structure. Runtime assets live under frontend. |

## Run locally

Use Node.js 22.18 or newer in the 22.x line, npm, JDK 21 with `JAVA_HOME` set, and MySQL 8.0.16+ with the MySQL client. Examples use Windows PowerShell in the repository root. On Unix use `npm` and `./mvnw`. Use a fresh development database. Back up existing data before upgrades.

### 1. Initialize MySQL

```powershell
Set-Location database
mysql -u root -p -e "source init.sql"
mysql -u root -p -e "source verify.sql"
Set-Location ..
```

Run from `database/` so nested SQL paths resolve. Supply the migration account password at the prompt. Check for 22 base tables, 88 products, 88 placements and zero negative balances. Create a separate application account with SELECT, INSERT, UPDATE and DELETE on `virtualmart_db` using your database administration tool. See [database setup](database/README.md).

### 2. Start the backend

Copy the example only if you have no local file. Fill in the database username and password privately. Generate independent random values for `JWT_SECRET` and the optional first-admin setup key. Keep them stable across restarts and out of Git. For example, use a password manager to generate 64 random alphanumeric characters for each.

```powershell
Set-Location backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env privately before continuing.
.\mvnw.cmd -B -ntp verify
java -jar target/virtualmart-api.jar
```

Open [the category API](http://localhost:8080/api/categories). The working directory must be `backend/` for the local .env import. OS environment variables are also supported.

### 3. Start the frontend in another terminal

```powershell
Set-Location frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev
```

Open [VirtualMart](http://localhost:5173). Vite proxies `/api` to port 8080. Check `VM_API_PROXY` if you use another port. If Vite is already running, open its printed URL. The frontend requires a working API to display products.

**Windows launcher.** [Start VirtualMart.cmd](Start%20VirtualMart.cmd) is a separate local mode. Install the frontend dependencies first. On first use choose a dedicated local MySQL instance or an empty existing MySQL installation. The dedicated configuration uses ports 3307, 8081 and [5177](http://127.0.0.1:5177). Its saved settings belong to the current Windows user. Avoid running two copies. The launcher reuses existing builds.

## Demo walkthrough

1. Open **Login → Create account**, register with test details, sign out and sign in again. No default passwords are supplied.
2. Select **Enter Virtual Store**. Use **WASD** or arrow keys, **Shift** to move faster, drag to look or use **Mouse look**, **E** to interact, **B** to inspect the basket and **Esc** to release the pointer. Touch users can use the joystick. **Shop in 2D** opens the alternative catalog.
3. Pick up a basket or select **Use trolley**. From the entrance, clothing and shoes are on the left, bakery and frozen foods on the right. Fridges F1–F4 are along the rear wall. Select a product and confirm the quantity.
4. Review at a checkout counter or use **My Basket → Proceed to Checkout**. Add a test delivery address and place a COD or demo order. Open **My Orders** to see the invoice and tracking.
5. In another browser session visit `/admin`. For initial setup configure `VM_ADMIN_SETUP_KEY` privately on the backend, restart, choose **Create admin account** and enter the key. Clear it and restart after provisioning. Keep admin and customer accounts separate.
6. In **Drivers** create a test driver. Confirm an order, assign the driver, then mark it packed and shipped. Use `/delivery` in a separate session. Request a code in customer tracking and enter it at handoff. Record COD only after receipt. See [administration](docs/admin.md) and [delivery](docs/delivery.md).

## Database design

| Area | Relationships and constraints |
| --- | --- |
| Identity | Users and roles join through user_roles. Addresses belong to a user. Passwords use BCrypt. |
| Merchandise | A category groups products. Image and 3D asset records reference product IDs. SKU is the stable catalog identifier. |
| Layout | Aisles contain shelves. Each product_shelf_positions row combines a shelf, product, local coordinates, facings and rotation. |
| Basket and sales | Cart items reference products. A unique cart-to-order link limits duplicates. Order items preserve names, quantities and unit prices. Money uses DECIMAL. |
| Inventory | Signed inventory transactions feed the product_stock view. Checkout locks inventory, validates quantities and computes totals on the server. |
| Fulfillment | Payments, deliveries and order events reference orders. Reviews, coupons and shopping sessions have schema support. |

See [the schema](database/migrations/001_schema.sql) and [ordered SQL entry point](database/init.sql) for exact keys and changes.

## REST API

Use [Swagger UI](http://localhost:8080/swagger-ui/index.html) or [OpenAPI JSON](http://localhost:8080/v3/api-docs) during development. Send JSON bodies and `Authorization: Bearer <access-token>` for protected operations. A 401 indicates missing or invalid authentication. A 403 indicates access denied. A 409 usually requires refreshing stock, cart version or order state.

| Examples | Purpose |
| --- | --- |
| POST `/api/auth/register`, POST `/api/auth/login`, GET `/api/auth/me` | Identity |
| GET `/api/products?q=milk&page=0&size=12`, GET `/api/categories` | Search and pagination |
| GET `/api/store/aisles`, `/api/store/shelves`, `/api/store/positions` | 3D layout |
| GET `/api/cart`, PUT `/api/cart/items/{id}`, GET `/api/addresses` | Shopping |
| POST `/api/orders`, GET `/api/orders/{id}`, GET `/api/orders/{id}/delivery` | Checkout and tracking |
| GET `/api/admin/dashboard`, POST `/api/admin/products` | Administrator operations |
| GET `/api/driver/jobs`, POST `/api/driver/jobs/{id}/complete` | Assigned deliveries |

[API guide and examples](backend/API.md)

## End-to-end verification

Install Chrome and the MySQL server binaries on Windows. Use a local test build with `VITE_API_BASE_URL=/api`. The test runner creates disposable services and test accounts. Never run the underlying mutation scripts against shared data.

```powershell
node tests/audit.mjs
Set-Location frontend
npm.cmd run build
Set-Location ../backend
.\mvnw.cmd -B -ntp verify
$env:VM_REGRESSION = '1'
powershell.exe -NoProfile -File .\verify-api.ps1 -Integration
```

See [TESTING.md](TESTING.md) for evidence and limitations. Rebuild the frontend after testing to remove screenshot artifacts.

## Deployment options

| Option | What runs | What you supply |
| --- | --- | --- |
| Frontend only | Vercel serves the React build | An existing reachable API, configured CORS and a working database behind it |
| Complete hosted application | Vercel frontend, Render Docker API, TiDB Cloud Starter | Hosting accounts, network access, TLS, secrets, schema and first admin |
| Self-hosted stack | Caddy, Spring Boot and MySQL via Compose | Docker host, domain, persistent storage, secrets and backups |

Read [deployment and publication steps](deployment/README.md) before connecting GitHub. No credentials, hosted service, real payment processing or public URL come with this repository.
